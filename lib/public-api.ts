import type { NormalizedSchedule } from "./domain.ts";
import { todayInTimeZone } from "./date.ts";
import { filterSchedule, parseScheduleFilters } from "./filters.ts";
import { getMunicipalitiesByPostcode, getMunicipalityPath } from "./district.ts";
import { getNextCollectionGroup } from "./schedule.ts";

export const publicJsonHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
  "Content-Type": "application/json; charset=utf-8",
  // Machine-readable endpoints; the HTML page is the indexable version.
  "X-Robots-Tag": "noindex",
};

export function unsupportedPostcodeResponse() {
  return Response.json(
    { error: "unsupported_postcode", message: "Diese Postleitzahl wird noch nicht unterstützt." },
    { status: 404, headers: publicJsonHeaders },
  );
}

export function selectionRequiredResponse(postcode: string) {
  return Response.json(
    {
      error: "selection_required",
      message: "Für diese Postleitzahl muss ein Ort oder eine Straße ausgewählt werden.",
      locations: getMunicipalitiesByPostcode(postcode).map((municipality) => ({
        name: municipality.name,
        path: getMunicipalityPath(municipality),
        streetRequired: municipality.streets.length > 0,
      })),
      registry: "/rhein-lahn-kreis.json",
    },
    { status: 409, headers: publicJsonHeaders },
  );
}

export function fullScheduleResponse(request: Request, schedule: NormalizedSchedule) {
  try {
    const filters = parseScheduleFilters(new URL(request.url).searchParams);
    return Response.json(filterSchedule(schedule, filters), { headers: publicJsonHeaders });
  } catch (error) {
    return Response.json(
      { error: "invalid_filter", message: error instanceof Error ? error.message : "Ungültiger Filter." },
      { status: 400, headers: publicJsonHeaders },
    );
  }
}

export function nextScheduleResponse(schedule: NormalizedSchedule) {
  const asOf = todayInTimeZone(schedule.location.timezone);
  const { location } = schedule;
  const next = getNextCollectionGroup(schedule.collections, asOf);
  return Response.json(
    {
      schemaVersion: schedule.schemaVersion,
      asOf,
      location: {
        id: location.id,
        name: location.name,
        postalCode: location.postalCode,
        state: location.state,
        district: location.district,
        countryCode: location.countryCode,
        timezone: location.timezone,
        ...(location.street ? { street: location.street } : {}),
      },
      next,
      meta: schedule.meta,
    },
    { headers: publicJsonHeaders },
  );
}

export function trmnlScheduleResponse(schedule: NormalizedSchedule) {
  const asOf = todayInTimeZone(schedule.location.timezone);
  const { location } = schedule;
  return Response.json(
    {
      schemaVersion: schedule.schemaVersion,
      asOf,
      location: {
        id: location.id,
        name: location.name,
        postalCode: location.postalCode,
        state: location.state,
        district: location.district,
        countryCode: location.countryCode,
        timezone: location.timezone,
        ...(location.street ? { street: location.street } : {}),
      },
      upcoming: getNextCollectionGroup(schedule.collections, asOf),
      meta: schedule.meta,
    },
    { headers: publicJsonHeaders },
  );
}

export function publicJsonOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
