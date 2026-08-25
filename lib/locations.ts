import type { Location } from "./domain.ts";
import {
  createDistrictLocation,
  getMunicipalitiesByPostcode,
  isSupportedPostalCode,
  MUNICIPALITIES,
} from "./district.ts";

export const LOCATIONS: readonly Location[] = MUNICIPALITIES.flatMap(
  (municipality) =>
    municipality.streets.length > 0
      ? municipality.streets.map((street) =>
          createDistrictLocation(municipality, street),
        )
      : [createDistrictLocation(municipality)],
);

export function getLocationByPostalCode(postalCode: string): Location | undefined {
  const municipalities = getMunicipalitiesByPostcode(postalCode);
  if (municipalities.length !== 1 || municipalities[0].streets.length > 0) {
    return undefined;
  }
  return createDistrictLocation(municipalities[0]);
}

export { isSupportedPostalCode };
