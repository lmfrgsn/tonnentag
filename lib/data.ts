import schedulesJson from "../data/rhein-lahn-schedules.json" with { type: "json" };
import type { Collection, NormalizedSchedule } from "./domain.ts";
import {
  createDistrictLocation,
  getAreaKey,
  getMunicipalitiesByPostcode,
  getMunicipality,
  getStreet,
  type DistrictMunicipality,
  type DistrictStreet,
} from "./district.ts";
import { deterministicCollectionId } from "./normalize.ts";

type CollectionTemplate = Omit<Collection, "id">;
type DistrictSnapshot = {
  areas: Record<string, { template: string; fetchedAt: string; sourceUrl: string }>;
  templates: Record<string, CollectionTemplate[]>;
};

const snapshot = schedulesJson as DistrictSnapshot;
const STALE_AFTER_MS = 8 * 24 * 60 * 60 * 1000;

export async function getScheduleByPostalCode(
  postalCode: string,
  now: Date = new Date(),
): Promise<NormalizedSchedule | undefined> {
  const municipalities = getMunicipalitiesByPostcode(postalCode);
  if (municipalities.length !== 1 || municipalities[0].streets.length > 0) {
    return undefined;
  }
  return getScheduleForArea(municipalities[0], undefined, now);
}

export async function getScheduleByPath(
  postalCode: string,
  municipalitySlug: string,
  streetSlug?: string,
  now: Date = new Date(),
): Promise<NormalizedSchedule | undefined> {
  const municipality = getMunicipality(postalCode, municipalitySlug);
  if (!municipality) return undefined;
  if (municipality.streets.length === 0) {
    if (streetSlug) return undefined;
    return getScheduleForArea(municipality, undefined, now);
  }
  if (!streetSlug) return undefined;
  const street = getStreet(municipality, streetSlug);
  if (!street) return undefined;
  return getScheduleForArea(municipality, street, now);
}

export async function getScheduleForArea(
  municipality: DistrictMunicipality,
  street?: DistrictStreet,
  now: Date = new Date(),
): Promise<NormalizedSchedule | undefined> {
  const location = createDistrictLocation(municipality, street);
  const area = snapshot.areas[getAreaKey(municipality, street)];
  const template = area ? snapshot.templates[area.template] : undefined;
  const schedule =
    area && template
      ? {
          schemaVersion: 1 as const,
          location,
          collections: template.map((collection) => ({
            ...collection,
            id: deterministicCollectionId(location, collection.date, collection.type),
          })),
          meta: {
            fetchedAt: area.fetchedAt,
            sourceUrl: area.sourceUrl,
            stale: false,
          },
        }
      : undefined;

  if (!schedule) return undefined;

  const fetchedAt = new Date(schedule.meta.fetchedAt).getTime();
  return {
    ...schedule,
    meta: {
      ...schedule.meta,
      stale:
        Number.isNaN(fetchedAt) || now.getTime() - fetchedAt > STALE_AFTER_MS,
    },
  };
}
