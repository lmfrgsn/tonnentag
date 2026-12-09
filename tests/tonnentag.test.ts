import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";
import {
  findDataScriptUrl,
  parseRlkDataScript,
  resolveRlkPlace,
  RlkAbfallSource,
  rlkPlaceToSourceSchedule,
  rlkSlug,
  type RlkData,
  type RlkPlace,
} from "../lib/adapters/rlk-abfall.ts";
import { createLlmsText } from "../lib/agent-docs.ts";
import { BIN_COLORS, renderBinIconSvg } from "../lib/bin-icon.ts";
import { getScheduleByPath, getScheduleByPostalCode } from "../lib/data.ts";
import {
  differenceInCalendarDays,
  todayInTimeZone,
} from "../lib/date.ts";
import type {
  NormalizedSchedule,
  SourceSchedule,
  WasteScheduleSource,
} from "../lib/domain.ts";
import {
  getAllIndexablePaths,
  getCanonicalPostcodePath,
  getAreaPath,
  getAllPostcodes,
  getMunicipalitiesByPostcode,
  getMunicipality,
  createDistrictLocation,
  MUNICIPALITIES,
} from "../lib/district.ts";
import { filterSchedule, parseScheduleFilters } from "../lib/filters.ts";
import { getLocationByPostalCode } from "../lib/locations.ts";
import {
  deterministicCollectionId,
  normalizeCollectionType,
  normalizeSourceSchedule,
} from "../lib/normalize.ts";
import { refreshSchedules } from "../lib/refresh.ts";
import {
  createReminderChatUrl,
  createReminderPrompt,
} from "../lib/reminder.ts";
import { getNextCollectionType } from "../lib/next-collection.ts";
import { getNextCollectionGroup } from "../lib/schedule.ts";
import {
  canPublishSnapshot,
  maximumRetainedAreas,
} from "../lib/snapshot-publication.ts";
import { MemoryScheduleStore } from "../lib/storage.ts";
import { validateSchedule } from "../lib/validation.ts";
import { createWebManifest } from "../lib/web-manifest.ts";
import { createScheduleMetadata, createWebsiteJsonLd } from "../lib/seo.ts";

const location = getLocationByPostalCode("65629")!;
const fetchedAt = "2026-08-25T08:00:00.000Z";
const sourceUrl = "https://example.test/calendar.ics";

function source(events: SourceSchedule["events"]): SourceSchedule {
  return { events, fetchedAt, sourceUrl, warnings: [] };
}

function schedule(events: SourceSchedule["events"]): NormalizedSchedule {
  return normalizeSourceSchedule(source(events), location);
}

async function rlkFixture() {
  return parseRlkDataScript(
    await readFile(resolve("tests/fixtures/rlk-abfall-daten.js"), "utf8"),
  );
}

/** The live place names and street table, each place given a recognisable one-date calendar. */
async function rlkStructure(): Promise<RlkData> {
  const { names, streets } = JSON.parse(
    await readFile(resolve("tests/fixtures/rlk-abfall-structure.json"), "utf8"),
  ) as { names: string[]; streets: RlkData["streets"] };
  const orte = Object.fromEntries(names.map((name) => [name, { vg: name }]));
  return { orte, streets };
}

function districtLocation(name: string, street?: string) {
  const municipality = MUNICIPALITIES.find((candidate) => candidate.name === name);
  assert.ok(municipality, `${name} is in the register`);
  const match = street
    ? municipality.streets.find((candidate) => candidate.name === street)
    : undefined;
  if (street) assert.ok(match, `${name}, ${street} is in the register`);
  return createDistrictLocation(municipality, match);
}

const bin = (dates: string[], d26?: string[]) => ({ wd: "Montag", dates, shifted: [], ...(d26 ? { d26: { dates: d26 } } : {}) });

test("finds the hashed data bundle on the rlk-abfall.de page", () => {
  const html = `<script src="https://rlk-abfall.de/wp-content/plugins/rlk-abfall/assets/app.4c66.js"></script>
    <script src="/wp-content/plugins/rlk-abfall/assets/daten.e5a7664523.js" defer></script>`;
  assert.equal(
    findDataScriptUrl(html),
    "https://rlk-abfall.de/wp-content/plugins/rlk-abfall/assets/daten.e5a7664523.js",
  );
  assert.throws(() => findDataScriptUrl("<html><body>Wartung</body></html>"));
});

test("extracts exactly one __RLK_DATA__ assignment from the unmodified bundle", async () => {
  const data = await rlkFixture();
  assert.ok(data.orte.Niederneisen.rm);
  assert.ok(!("_k" in data.orte.Niederneisen), "the fixture is the raw bundle, not the app's enriched copy");
  assert.deepEqual(data.streets.Lahnstein[1], ["Am Forsthaus", "becheln"]);

  const tricky = 'window.__RLK_DATA__ = {"orte":{"A":{"note":"} { \\" }"}},"streets":{}}; window.x = "{";';
  assert.equal((parseRlkDataScript(tricky).orte.A as unknown as { note: string }).note, '} { " }');
  assert.throws(() => parseRlkDataScript('window.__RLK_DATA__ = {"orte":'), /kein gültiges JavaScript/);
  assert.throws(() => parseRlkDataScript("<html>Fehler</html>"), /kein gültiges JavaScript/);

  // Commented, unexecuted, superseded or patched data is refused; only the one plain assignment counts.
  const data_ = '{"orte":{"A":{}},"streets":{}}';
  const refused: Array<[string, RegExp]> = [
    [`/* window.__RLK_DATA__ = ${data_}; */ var x = 1;`, /0-mal/],
    [`var x = 1; // window.__RLK_DATA__ = ${data_}`, /0-mal/],
    [`var y = "; window.__RLK_DATA__ = ${data_.replaceAll('"', "'")}";`, /0-mal/],
    [`if (false) { window.__RLK_DATA__ = ${data_}; }`, /nicht als Objekt/],
    [`function later() { window.__RLK_DATA__ = ${data_}; }`, /nicht als Objekt/],
    [`window.__RLK_DATA__ = ${data_}; window.__RLK_DATA__ = {"orte":{"B":{}},"streets":{}};`, /2-mal/],
    [`window.__RLK_DATA__ = ${data_}; window.__RLK_DATA__.orte = {};`, /2-mal/],
    [`window.__RLK_DATA__ = ${data_}; window["__RLK_DATA__"] = null;`, /2-mal/],
    [`window.__RLK_DATA__ = ${data_}; Object.assign(window, { __RLK_DATA__: {} });`, /2-mal/],
    [`window.__RLK_DATA__ = {"orte":{"A":{}},"streets":{}, "x": 1 + 1};`, /JSON|Unexpected/],
  ];
  for (const [script, message] of refused) assert.throws(() => parseRlkDataScript(script), message, script);
  // A commented-out copy next to the real assignment is just a comment.
  assert.ok(parseRlkDataScript(`/* x; window.__RLK_DATA__ = {} */ window.__RLK_DATA__ = ${data_};`).orte.A);
});

test("slugs names the same way as the site", () => {
  assert.equal(rlkSlug("St. Goarshausen"), "st-goarshausen");
  assert.equal(rlkSlug("Münchenroth"), "muenchenroth");
  assert.equal(rlkSlug("Hof Buchholz 'Tietz'"), "hof-buchholz-tietz");
});

test("maps every register area to exactly one place in the live structure", async () => {
  const data = await rlkStructure();
  let areas = 0;
  let withoutCollections = 0;
  for (const municipality of MUNICIPALITIES) {
    const streets = municipality.streets.length > 0 ? municipality.streets : [undefined];
    for (const street of streets) {
      areas += 1;
      const location = createDistrictLocation(municipality, street);
      const place = resolveRlkPlace(data, location);
      if (place === null) withoutCollections += 1;
    }
  }
  assert.equal(areas, 681);
  assert.equal(withoutCollections, 1);

  const placeOf = (name: string, street?: string) => resolveRlkPlace(data, districtLocation(name, street))?.vg;
  assert.equal(placeOf("Niederneisen"), "Niederneisen");
  assert.equal(placeOf("Sankt Goarshausen"), "St. Goarshausen");
  assert.equal(placeOf("Holzhausen an der Haide"), "Holzhausen");
  assert.equal(placeOf("Bad Ems", "Arzbacher Straße"), "Bad Ems 1");
  assert.equal(placeOf("Bad Ems", "Bahnhofstraße"), "Bad Ems 2");
  assert.equal(placeOf("Bad Ems", "Sankt Michael-Siedlung"), "Bad Ems 2");
  assert.equal(placeOf("Diez", "Aarstraße"), "Diez 1");
  assert.equal(placeOf("Lahnstein", "Adolfstraße"), "Lahnstein 1");
  assert.equal(placeOf("Diethardt", "OT Diethardt"), "Diethardt");
  assert.equal(placeOf("Diethardt", "OT Münchenroth"), "Münchenroth");
  assert.equal(resolveRlkPlace(data, districtLocation("Diez", "ohne festen Wohnsitz")), null);

  // Every Lahnstein street the site serves from another place's calendar.
  const crossPlace: Record<string, string> = {
    friedrichssegen: "Friedrichssegen", becheln: "Becheln", braubach: "Braubach",
    "bad-ems:2": "Bad Ems 2", sulzbach: "Sulzbach", fachbach: "Fachbach",
    dachsenhausen: "Dachsenhausen", nievern: "Nievern",
  };
  const rows = data.streets.Lahnstein.filter(([, zone]) => typeof zone === "string");
  assert.equal(rows.length, 27);
  for (const [street, zone] of rows) {
    assert.equal(placeOf("Lahnstein", street), crossPlace[zone as string], street);
  }
});

test("only the intended area is exempt from having collections", async () => {
  const data = await rlkStructure();
  const diez = MUNICIPALITIES.find(({ name }) => name === "Diez")!;
  const homeless = diez.streets.find(({ name }) => name === "ohne festen Wohnsitz")!;
  assert.equal(RlkAbfallSource.hasNoCollections(createDistrictLocation(diez, homeless)), true);
  const elsewhere = createDistrictLocation(MUNICIPALITIES.find(({ name }) => name === "Lahnstein")!, { ...homeless });
  assert.equal(RlkAbfallSource.hasNoCollections(elsewhere), false);
  assert.throws(() => resolveRlkPlace(data, elsewhere), /Straße fehlt/);
});

test("refuses ambiguous or malformed references instead of guessing", async () => {
  const base = await rlkStructure();
  const lahnstein = (zone: number | string): RlkData => ({
    ...base,
    streets: { ...base.streets, Lahnstein: [["Adolfstraße", zone]] },
  });
  const adolf = districtLocation("Lahnstein", "Adolfstraße");
  assert.throws(() => resolveRlkPlace(lahnstein("bad-ems:2:x"), adolf), /Ungültiger Bezirksverweis/);
  assert.throws(() => resolveRlkPlace(lahnstein("bad-ems:9"), adolf), /Unbekanntes Abfuhrgebiet/);
  assert.throws(() => resolveRlkPlace(lahnstein("bad-ems"), adolf), /Unbekanntes Abfuhrgebiet/);
  assert.throws(() => resolveRlkPlace(lahnstein("nirgendwo"), adolf), /Unbekanntes Abfuhrgebiet/);
  assert.throws(() => resolveRlkPlace(lahnstein(7), adolf), /Bezirk 7 fehlt/);

  const twice: RlkData = { ...base, streets: { ...base.streets, Lahnstein: [["Adolfstraße", 1], ["Adolfstrasse", 2]] } };
  assert.equal(rlkSlug("Adolfstraße") === rlkSlug("Adolfstrasse"), true);
  assert.throws(() => resolveRlkPlace(twice, adolf), /mehrfach/);

  const twoTables: RlkData = { ...base, streets: { ...base.streets, "lahnstein": [["Adolfstraße", 2]] } };
  assert.throws(() => resolveRlkPlace(twoTables, adolf), /Straßenverzeichnis mehrfach/);

  const clash: RlkData = { ...base, orte: { ...base.orte, "Nieder-neisen": {}, "Niederneisen ": {} } };
  assert.throws(() => resolveRlkPlace(clash, districtLocation("Niederneisen")), /Mehrdeutiger Ort/);
  assert.throws(() => resolveRlkPlace({ ...base, orte: {} }, districtLocation("Allendorf")), /Ort fehlt/);
});

test("turns both years of a place into a normalized schedule and rejects missing bins", async () => {
  const data = await rlkFixture();
  const niederneisen = districtLocation("Niederneisen");
  const upstream = rlkPlaceToSourceSchedule(data.orte.Niederneisen, sourceUrl, fetchedAt);
  const schedule = new RlkAbfallSource({ data, sourceUrl }).normalize(upstream, niederneisen);

  assert.equal(schedule.collections.length, 24);
  assert.deepEqual(schedule.collections.slice(0, 2).map(({ date, type }) => [date, type]), [
    ["2026-10-27", "paper"],
    ["2026-10-29", "yellow"],
  ]);
  assert.ok(schedule.collections.some(({ date, type }) => date === "2026-12-14" && type === "residual"));
  assert.ok(schedule.collections.some(({ date, type }) => date === "2027-01-05" && type === "organic"));
  assert.ok(schedule.collections.every(({ type }) => type !== "unknown"));
  assert.equal(rlkPlaceToSourceSchedule(null, sourceUrl, fetchedAt).events.length, 0);

  const full = { rm: bin(["2027-01-04"]), bio: bin(["2027-01-05"]), ppk: bin(["2027-01-06"]), dsd: bin(["2027-01-07"]) };
  const broken: Array<[string, RlkPlace]> = [
    ["no paper", { ...full, ppk: undefined }],
    ["empty dates", { ...full, rm: bin([]) }],
    ["bad date", { ...full, bio: bin(["7.1.2027"]) }],
    ["dates not a list", { ...full, dsd: { wd: "Montag", dates: "2027-01-07" } as never }],
    ["broken archived year", { ...full, rm: { ...bin(["2027-01-04"]), d26: { dates: null } } as never }],
  ];
  for (const [label, place] of broken) {
    assert.throws(() => rlkPlaceToSourceSchedule(place, sourceUrl, fetchedAt), /fehlt|Ungültige/, label);
  }
});

test("validates per year and bin, and keeps last year's snapshot as a baseline", () => {
  const dates = (year: number, type: string, count: number) =>
    Array.from({ length: count }, (_, index) => ({
      date: new Date(Date.UTC(year, 0, 1 + index * 7)).toISOString().slice(0, 10),
      sourceLabel: type,
    }));
  const calendar = (...parts: Array<ReturnType<typeof dates>>) =>
    normalizeSourceSchedule(source(parts.flat()), location);
  const now = new Date("2026-12-28T10:00:00Z");
  const previous = calendar(dates(2026, "Restabfall", 24), dates(2026, "Altpapier", 12), dates(2027, "Restabfall", 24), dates(2027, "Altpapier", 12));

  // Dropping a whole bin is caught even though the total barely changes.
  assert.throws(
    () => validateSchedule(calendar(dates(2026, "Restabfall", 24), dates(2027, "Restabfall", 40)), previous, now),
    /paper sind unerwartet von 12 auf 0/,
  );
  // Losing an archived year is fine: in January only 2027 and 2028 are left.
  const january = new Date("2027-01-04T10:00:00Z");
  validateSchedule(calendar(dates(2027, "Restabfall", 24), dates(2027, "Altpapier", 12), dates(2028, "Restabfall", 2)), previous, january);
  // A calendar with nothing ahead is refused, however recent.
  assert.throws(() => validateSchedule(calendar(dates(2026, "Restabfall", 20)), undefined, now), /keine kommenden/);
  // Losing the whole current year is not an "archived year": refused in December 2026.
  assert.throws(
    () => validateSchedule(calendar(dates(2027, "Restabfall", 24), dates(2027, "Altpapier", 12)), previous, now),
    /2026 (residual|paper) sind unerwartet/,
  );
  // Hazardous-waste and other `unknown` entries may disappear without failing a bin check.
  const withHazardous = calendar(dates(2026, "Restabfall", 24), dates(2026, "Schadstoffmobil", 6), dates(2027, "Restabfall", 24));
  validateSchedule(calendar(dates(2026, "Restabfall", 24), dates(2027, "Restabfall", 24)), withHazardous, now);
});

test("normalizes every supported label alias", () => {
  assert.equal(normalizeCollectionType("Restabfall"), "residual");
  assert.equal(normalizeCollectionType("Bioabfall"), "organic");
  assert.equal(normalizeCollectionType("Papier"), "paper");
  assert.equal(normalizeCollectionType("Altpapier"), "paper");
  assert.equal(normalizeCollectionType("Leichtstoffverpackungen"), "yellow");
  assert.equal(normalizeCollectionType(" LVP "), "yellow");
});

test("keeps local German calendar dates stable across UTC boundaries", () => {
  assert.equal(
    todayInTimeZone("Europe/Berlin", new Date("2026-03-28T23:30:00Z")),
    "2026-03-29",
  );
  assert.equal(differenceInCalendarDays("2026-03-30", "2026-03-29"), 1);
});

test("creates a portable reminder prompt for the location-specific next endpoint", () => {
  const prompt = createReminderPrompt("https://www.tonnentag.com/65629/next.json");
  assert.match(prompt, /täglich um 19:00 Uhr/);
  assert.match(prompt, /https:\/\/www\.tonnentag\.com\/65629\/next\.json/);
  assert.match(prompt, /next\.date/);
  assert.match(prompt, /meta\.stale/);
  assert.match(prompt, /next\.collections\[\]\.label/);
  assert.match(prompt, /Für morgen rausstellen: \{Tonnen\}\./);
});

test("creates prefilled ChatGPT and Claude reminder links", () => {
  const prompt = "Erinnere mich morgen an die Papiertonne.";
  const chatGptUrl = new URL(createReminderChatUrl("chatgpt", prompt));
  const claudeUrl = new URL(createReminderChatUrl("claude", prompt));

  assert.equal(chatGptUrl.origin, "https://chatgpt.com");
  assert.equal(chatGptUrl.pathname, "/");
  assert.equal(chatGptUrl.searchParams.get("q"), prompt);
  assert.equal(claudeUrl.origin, "https://claude.ai");
  assert.equal(claudeUrl.pathname, "/new");
  assert.equal(claudeUrl.searchParams.get("q"), prompt);
});

test("deduplicates identical entries, preserves two types on one day, and sorts", () => {
  const normalized = schedule([
    { date: "2026-09-03", sourceLabel: "Gelbe Tonne" },
    { date: "2026-09-01", sourceLabel: "Papier" },
    { date: "2026-09-01", sourceLabel: "Bioabfall" },
    { date: "2026-09-01", sourceLabel: "Papier" },
  ]);
  assert.equal(normalized.collections.length, 3);
  assert.deepEqual(
    normalized.collections.map(({ date, type }) => [date, type]),
    [
      ["2026-09-01", "organic"],
      ["2026-09-01", "paper"],
      ["2026-09-03", "yellow"],
    ],
  );
});

test("preserves unknown labels and creates deterministic IDs", () => {
  const first = schedule([{ date: "2026-11-11", sourceLabel: " Problemabfall " }]);
  const second = schedule([{ date: "2026-11-11", sourceLabel: "Problemabfall" }]);
  assert.equal(first.collections[0].type, "unknown");
  assert.equal(first.collections[0].sourceLabel, "Problemabfall");
  assert.equal(first.collections[0].id, second.collections[0].id);
  assert.equal(
    first.collections[0].id,
    deterministicCollectionId(location, "2026-11-11", "unknown"),
  );
});

test("validates and applies JSON filters", () => {
  const normalized = schedule([
    { date: "2026-08-31", sourceLabel: "Bioabfall" },
    { date: "2026-09-01", sourceLabel: "Altpapier" },
    { date: "2026-09-03", sourceLabel: "Gelbe Tonne" },
  ]);
  const filters = parseScheduleFilters(
    new URLSearchParams("from=2026-09-01&to=2026-09-03&type=paper"),
  );
  assert.deepEqual(
    filterSchedule(normalized, filters).collections.map(({ type }) => type),
    ["paper"],
  );
  assert.throws(() => parseScheduleFilters(new URLSearchParams("from=01.09.2026")));
  assert.throws(() => parseScheduleFilters(new URLSearchParams("type=glass")));
  assert.throws(() => parseScheduleFilters(new URLSearchParams("future=true")));
});

test("returns every collection on the next collection day", () => {
  const normalized = schedule([
    { date: "2026-08-31", sourceLabel: "Restabfall" },
    { date: "2026-09-01", sourceLabel: "Altpapier" },
    { date: "2026-09-01", sourceLabel: "Bioabfall" },
    { date: "2026-09-03", sourceLabel: "Gelbe Tonne" },
  ]);
  const next = getNextCollectionGroup(normalized.collections, "2026-09-01");
  assert.equal(next?.date, "2026-09-01");
  assert.deepEqual(
    next?.collections.map(({ type }) => type),
    ["organic", "paper"],
  );
  assert.equal(
    getNextCollectionGroup(normalized.collections, "2027-01-01"),
    null,
  );
});

test("retains the last known good schedule when an empty refresh is rejected", async () => {
  const previous = schedule([
    { date: "2026-08-31", sourceLabel: "Bioabfall" },
    { date: "2026-09-01", sourceLabel: "Altpapier" },
  ]);
  const store = new MemoryScheduleStore([previous]);
  const emptySource: WasteScheduleSource = {
    async fetch() {
      return source([]);
    },
    normalize(sourceSchedule, sourceLocation) {
      return normalizeSourceSchedule(sourceSchedule, sourceLocation);
    },
  };
  const result = await refreshSchedules({
    locations: [location],
    source: emptySource,
    store,
    now: new Date(fetchedAt),
  });
  assert.equal(result.failures.length, 1);
  assert.deepEqual(await store.get(location.id), previous);
});

test("reports a source failure without replacing cached data", async () => {
  const previous = schedule([{ date: "2026-09-01", sourceLabel: "Altpapier" }]);
  const store = new MemoryScheduleStore([previous]);
  const failingSource: WasteScheduleSource = {
    async fetch() {
      throw new Error("Quelle nicht erreichbar");
    },
    normalize() {
      throw new Error("unreachable");
    },
  };
  const result = await refreshSchedules({
    locations: [location],
    source: failingSource,
    store,
    now: new Date(fetchedAt),
  });
  assert.equal(result.failures[0].error, "Quelle nicht erreichbar");
  assert.deepEqual(await store.get(location.id), previous);
});

test("publishes only complete district refreshes within the fallback budget", () => {
  assert.equal(maximumRetainedAreas(681), 13);
  assert.equal(
    canPublishSnapshot({
      expectedAreas: 681,
      coveredAreas: 681,
      refreshedAreas: 668,
      retainedAreas: 13,
    }),
    true,
  );
  assert.equal(
    canPublishSnapshot({
      expectedAreas: 681,
      coveredAreas: 680,
      refreshedAreas: 680,
      retainedAreas: 0,
    }),
    false,
  );
  assert.equal(
    canPublishSnapshot({
      expectedAreas: 681,
      coveredAreas: 681,
      refreshedAreas: 667,
      retainedAreas: 14,
    }),
    false,
  );
});

test("routes supported and unsupported postcodes through the registry", () => {
  assert.equal(getLocationByPostalCode("65629")?.name, "Niederneisen");
  assert.equal(getLocationByPostalCode("10115"), undefined);
});

test("registers the complete Rhein-Lahn-Kreis coverage map", () => {
  assert.equal(MUNICIPALITIES.length, 137);
  assert.equal(getAllPostcodes().length, 24);
  assert.equal(
    MUNICIPALITIES.reduce((sum, municipality) => sum + municipality.streets.length, 0),
    548,
  );
  assert.ok(getMunicipalitiesByPostcode("56357").length > 1);
});

test("resolves village and street-specific schedules from the district snapshot", async () => {
  const niederneisen = await getScheduleByPostalCode("65629");
  assert.equal(niederneisen?.location.name, "Niederneisen");
  assert.ok((niederneisen?.collections.length ?? 0) > 0);

  const lahnstein = getMunicipality("56112", "lahnstein")!;
  const street = lahnstein.streets.find(
    (candidate) => candidate.slug === "adolf-kolping-ufer",
  )!;
  const streetSchedule = await getScheduleByPath(
    "56112",
    "lahnstein",
    street.slug,
  );
  assert.equal(streetSchedule?.location.street?.name, "Adolf-Kolping-Ufer");
  assert.ok((streetSchedule?.collections.length ?? 0) > 0);
  assert.equal(
    getAreaPath(lahnstein, street),
    "/56112/lahnstein/adolf-kolping-ufer",
  );
});

test("renders the default and collection-aware bin favicons", () => {
  assert.match(renderBinIconSvg(), /fill="#20211e"/);
  assert.match(renderBinIconSvg("organic"), new RegExp(BIN_COLORS.organic));
  assert.match(renderBinIconSvg("paper"), new RegExp(BIN_COLORS.paper));
  assert.match(renderBinIconSvg("yellow"), new RegExp(BIN_COLORS.yellow));
});

test("builds install manifests for the site and a saved location", () => {
  const general = createWebManifest();
  assert.equal(general.start_url, "/");
  assert.equal(general.icons?.[0].src, "/app-icons/default/192");

  const local = createWebManifest({
    name: "Tonnentag – Niederneisen",
    shortName: "Niederneisen",
    startUrl: "/65629",
    type: "organic",
  });
  assert.equal(local.start_url, "/65629");
  assert.equal(local.icons?.[0].src, "/app-icons/organic/192");
  assert.equal(local.icons?.[3].purpose, "maskable");
});

test("publishes agent guidance with use cases and navigable links", () => {
  const text = createLlmsText("https://tonnentag.vercel.app/");
  assert.match(text, /## Wann Tonnentag verwenden/);
  assert.match(
    text,
    /\[Gebiets- und URL-Verzeichnis\]\(https:\/\/tonnentag\.vercel\.app\/rhein-lahn-kreis\.json\)/,
  );
  assert.match(text, /1\.100-Liter-Restabfallbehälter/);
  assert.match(text, /## Wiederkehrende Erinnerungen/);
  assert.match(text, /next\.date/);
});

test("describes Tonnentag as both a website and software application", () => {
  const jsonLd = createWebsiteJsonLd();
  assert.deepEqual(
    jsonLd["@graph"].map((entry) => entry["@type"]),
    ["WebSite", "SoftwareApplication"],
  );
  assert.equal(jsonLd["@graph"][1].isAccessibleForFree, true);
});

test("chooses the next bin color for install metadata", () => {
  const normalized = schedule([
    { date: "2026-08-31", sourceLabel: "Bioabfall" },
    { date: "2026-09-01", sourceLabel: "Altpapier" },
  ]);
  assert.equal(
    getNextCollectionType(normalized, new Date("2026-08-25T08:00:00.000Z")),
    "organic",
  );
});

test("lists exactly one canonical, resolvable URL per page for the sitemap", async () => {
  const paths = getAllIndexablePaths();
  assert.equal(new Set(paths).size, paths.length);
  // /56112 and /56130 duplicate their municipality street selector.
  assert.equal(getCanonicalPostcodePath("56112"), "/56112/lahnstein");
  assert.equal(getCanonicalPostcodePath("56130"), "/56130/bad-ems");
  assert.equal(getCanonicalPostcodePath("65629"), "/65629");
  assert.equal(getCanonicalPostcodePath("56357"), "/56357");
  assert.ok(!paths.includes("/56112"));
  assert.ok(paths.includes("/56112/lahnstein"));
  assert.ok(paths.includes("/56357"));
  // Every postcode, municipality and street remains reachable.
  assert.equal(
    paths.length,
    24 - 2 + MUNICIPALITIES.filter((m) => getAreaPath(m) !== `/${m.postalCode}`).length + 548,
  );
  for (const path of paths) {
    const [postcode, municipality, street] = path.slice(1).split("/");
    if (!municipality) {
      assert.ok(getMunicipalitiesByPostcode(postcode).length > 0, path);
      continue;
    }
    const area = getMunicipality(postcode, municipality);
    assert.ok(area, path);
    if (street || area.streets.length === 0) {
      assert.ok(await getScheduleByPath(postcode, municipality, street), path);
    }
  }
});

test("describes the next collection and actual waste types in metadata", async () => {
  const schedule = (await getScheduleByPostalCode("65629"))!;
  const metadata = createScheduleMetadata({
    schedule,
    municipalityName: "Niederneisen",
    postalCode: "65629",
    canonicalPath: "/65629",
    manifestPath: "/65629/manifest.webmanifest",
  });
  assert.equal(metadata.title, "Abfuhrtermine Niederneisen (65629)");
  assert.match(String(metadata.description), /^(Nächste Abfuhr in Niederneisen: .+ am |Abfuhrtermine für)/);
  assert.match(String(metadata.description), /Restabfall/);
  assert.equal(metadata.alternates?.canonical, "/65629");
});

test("does not advertise past dates once the calendar has run out", async () => {
  const schedule = (await getScheduleByPostalCode("65629"))!;
  const lastDate = schedule.collections.at(-1)!.date;
  const [y, m, d] = lastDate.split("-").map(Number);
  const afterLast = new Date(Date.UTC(y, m - 1, d + 2, 12));
  const metadata = createScheduleMetadata({
    schedule,
    municipalityName: "Niederneisen",
    postalCode: "65629",
    canonicalPath: "/65629",
    manifestPath: "/65629/manifest.webmanifest",
    now: afterLast,
  });
  const description = String(metadata.description);
  assert.doesNotMatch(description, /Nächste Abfuhr/);
  assert.doesNotMatch(description, /\b20\d\d\b/);
  assert.match(description, /keine weiteren Abfuhrtermine/);
});
