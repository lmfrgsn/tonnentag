import registryJson from "../data/rhein-lahn-locations.json" with { type: "json" };
import type { Location } from "./domain.ts";

export type DistrictStreet = {
  id: string;
  name: string;
  slug: string;
};

export type DistrictMunicipality = {
  id: string;
  name: string;
  slug: string;
  postalCode: string;
  streets: DistrictStreet[];
};

export type LookupMunicipality = {
  name: string;
  slug: string;
  postalCode: string;
  streets: Array<Pick<DistrictStreet, "name" | "slug">>;
};

type DistrictRegistry = {
  schemaVersion: 1;
  district: string;
  sourcePage: string;
  municipalities: DistrictMunicipality[];
};

export const DISTRICT_REGISTRY = registryJson as DistrictRegistry;
export const MUNICIPALITIES = DISTRICT_REGISTRY.municipalities;

const byPostcode = new Map<string, DistrictMunicipality[]>();
for (const municipality of MUNICIPALITIES) {
  const values = byPostcode.get(municipality.postalCode) ?? [];
  values.push(municipality);
  byPostcode.set(municipality.postalCode, values);
}

export const POSTCODE_LOOKUP: Readonly<
  Record<string, readonly LookupMunicipality[]>
> = Object.fromEntries(
  [...byPostcode].map(([postcode, municipalities]) => [
    postcode,
    municipalities.map(({ name, slug, postalCode, streets }) => ({
      name,
      slug,
      postalCode,
      streets: streets.map(({ name: streetName, slug: streetSlug }) => ({
        name: streetName,
        slug: streetSlug,
      })),
    })),
  ]),
);

export function getMunicipalitiesByPostcode(
  postalCode: string,
): readonly DistrictMunicipality[] {
  return byPostcode.get(postalCode) ?? [];
}

export function isSupportedPostalCode(postalCode: string): boolean {
  return byPostcode.has(postalCode);
}

export function getMunicipality(
  postalCode: string,
  slug: string,
): DistrictMunicipality | undefined {
  return getMunicipalitiesByPostcode(postalCode).find(
    (municipality) => municipality.slug === slug,
  );
}

export function getStreet(
  municipality: DistrictMunicipality,
  slug: string,
): DistrictStreet | undefined {
  return municipality.streets.find((street) => street.slug === slug);
}

export function getAreaKey(
  municipality: DistrictMunicipality,
  street?: DistrictStreet,
): string {
  return street ? `${municipality.id}:${street.id}` : municipality.id;
}

export function getMunicipalityPath(municipality: DistrictMunicipality): string {
  const peers = getMunicipalitiesByPostcode(municipality.postalCode);
  if (peers.length === 1 && municipality.streets.length === 0) {
    return `/${municipality.postalCode}`;
  }
  return `/${municipality.postalCode}/${municipality.slug}`;
}

export function getAreaPath(
  municipality: DistrictMunicipality,
  street?: DistrictStreet,
): string {
  const municipalityPath = getMunicipalityPath(municipality);
  return street ? `${municipalityPath}/${street.slug}` : municipalityPath;
}

export function createDistrictLocation(
  municipality: DistrictMunicipality,
  street?: DistrictStreet,
): Location {
  const query = new URLSearchParams({ gemeinde: municipality.id });
  if (street) query.set("strasse", street.id);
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
      url: `${DISTRICT_REGISTRY.sourcePage}?${query}`,
    },
  };
}

export function getAllAreaPaths(): string[] {
  return MUNICIPALITIES.flatMap((municipality) =>
    municipality.streets.length > 0
      ? municipality.streets.map((street) => getAreaPath(municipality, street))
      : [getAreaPath(municipality)],
  );
}

export function getAllPostcodes(): string[] {
  return [...byPostcode.keys()].sort();
}
