import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { RLK_PAGE_URL, RlkAbfallSource } from "../lib/adapters/rlk-abfall.ts";
import type { Collection, Location, NormalizedSchedule } from "../lib/domain.ts";
import { yearInTimeZone } from "../lib/date.ts";
import { deterministicCollectionId } from "../lib/normalize.ts";
import {
  canPublishSnapshot,
  maximumRetainedAreas,
} from "../lib/snapshot-publication.ts";
import { validateSchedule } from "../lib/validation.ts";

type Street = { id: string; name: string; slug: string };
type Municipality = {
  id: string;
  name: string;
  slug: string;
  postalCode: string;
  streets: Street[];
};
type Registry = { municipalities: Municipality[] };
type CollectionTemplate = Omit<Collection, "id">;
type AreaSnapshot = { template: string; fetchedAt: string; sourceUrl: string };
type DistrictSnapshot = {
  schemaVersion: 1;
  year: number;
  generatedAt: string;
  areas: Record<string, AreaSnapshot>;
  templates: Record<string, CollectionTemplate[]>;
  failures: Array<{ area: string; error: string }>;
};

const registryPath = resolve("data", "rhein-lahn-locations.json");
const outputPath = resolve("data", "rhein-lahn-schedules.json");
const temporaryOutputPath = resolve("data", "rhein-lahn-schedules.next.json");
const registry = JSON.parse(await readFile(registryPath, "utf8")) as Registry;
const now = new Date();
const year = yearInTimeZone("Europe/Berlin", now);
// One fetch of rlk-abfall.de serves every area (the adapter caches the district data).
const source = new RlkAbfallSource();

function areaKey(municipality: Municipality, street?: Street): string {
  return street ? `${municipality.id}:${street.id}` : municipality.id;
}

function locationFor(municipality: Municipality, street?: Street): Location {
  return {
    id: `de-rp-rhein-lahn-${municipality.slug}${street ? `-${street.slug}` : ""}`,
    name: municipality.name,
    slug: municipality.slug,
    postalCode: municipality.postalCode,
    state: "Rheinland-Pfalz",
    district: "Rhein-Lahn-Kreis",
    countryCode: "DE",
    timezone: "Europe/Berlin",
    street,
    source: {
      provider: "Rhein-Lahn-Kreis Abfallwirtschaft",
      locationId: municipality.id,
      streetId: street?.id,
      url: RLK_PAGE_URL,
    },
  };
}

const areas = registry.municipalities.flatMap<{
  municipality: Municipality;
  street?: Street;
}>((municipality) =>
  municipality.streets.length > 0
    ? municipality.streets.map((street) => ({ municipality, street }))
    : [{ municipality, street: undefined }],
);

let previousSnapshot: DistrictSnapshot | undefined;

try {
  const previous = JSON.parse(await readFile(outputPath, "utf8")) as DistrictSnapshot;
  // The source carries this year and next, so last year's snapshot is still a usable fallback
  // and baseline in January.
  if (previous.year >= year - 1) previousSnapshot = previous;
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const snapshot: DistrictSnapshot = {
  schemaVersion: 1,
  year,
  generatedAt: now.toISOString(),
  areas: {},
  templates: {},
  failures: [],
};

let cursor = 0;
let completed = 0;
let refreshed = 0;
let retained = 0;

function previousScheduleFor(
  location: Location,
  key: string,
): NormalizedSchedule | undefined {
  const area = previousSnapshot?.areas[key];
  const template = area ? previousSnapshot?.templates[area.template] : undefined;
  if (!area || !template) return undefined;

  return {
    schemaVersion: 1,
    location,
    collections: template.map((collection) => ({
      ...collection,
      id: deterministicCollectionId(
        location,
        collection.date,
        collection.type,
      ),
    })),
    meta: {
      fetchedAt: area.fetchedAt,
      sourceUrl: area.sourceUrl,
      stale: false,
    },
  };
}

function retainPreviousArea(key: string): boolean {
  const area = previousSnapshot?.areas[key];
  const template = area ? previousSnapshot?.templates[area.template] : undefined;
  if (!area || !template) return false;

  snapshot.areas[key] = area;
  snapshot.templates[area.template] = template;
  retained += 1;
  return true;
}

async function fetchArea(municipality: Municipality, street?: Street) {
  const key = areaKey(municipality, street);
  const location = locationFor(municipality, street);
  try {
    const upstream = await source.fetch(location, now);
    const schedule = source.normalize(upstream, location);
    // Diez "ohne festen Wohnsitz" has no regular collections by design; everything else must validate.
    if (!RlkAbfallSource.hasNoCollections(location)) {
      validateSchedule(schedule, previousScheduleFor(location, key), now);
    }
    const template = schedule.collections.map(
      ({ date, type, label, sourceLabel }) => ({ date, type, label, sourceLabel }),
    );
    const fingerprint = createHash("sha256")
      .update(JSON.stringify(template))
      .digest("hex")
      .slice(0, 16);
    snapshot.templates[fingerprint] ??= template;
    snapshot.areas[key] = {
      template: fingerprint,
      fetchedAt: schedule.meta.fetchedAt,
      sourceUrl: schedule.meta.sourceUrl,
    };
    refreshed += 1;
  } catch (error) {
    retainPreviousArea(key);
    snapshot.failures.push({
      area: key,
      error: error instanceof Error ? error.message : "Unbekannter Fehler",
    });
  }
}

async function worker() {
  while (cursor < areas.length) {
    const index = cursor++;
    const area = areas[index];
    await fetchArea(area.municipality, area.street);
    completed += 1;
    if (completed % 25 === 0) {
      console.log(`${completed}/${areas.length}`);
    }
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 75));
  }
}

await Promise.all(Array.from({ length: 4 }, worker));
snapshot.generatedAt = new Date().toISOString();

const coveredAreas = Object.keys(snapshot.areas).length;
const maxRetainedAreas = maximumRetainedAreas(areas.length);
const canPublish = canPublishSnapshot({
  expectedAreas: areas.length,
  coveredAreas,
  refreshedAreas: refreshed,
  retainedAreas: retained,
});

if (canPublish) {
  await writeFile(
    temporaryOutputPath,
    `${JSON.stringify(snapshot)}\n`,
    "utf8",
  );
  await rename(temporaryOutputPath, outputPath);
}

console.log(
  JSON.stringify(
    {
      outputPath,
      areas: coveredAreas,
      expectedAreas: areas.length,
      templates: Object.keys(snapshot.templates).length,
      refreshed,
      retained,
      maxRetainedAreas,
      published: canPublish,
      failures: snapshot.failures,
    },
    null,
    2,
  ),
);

if (!canPublish) {
  process.exitCode = 1;
}
