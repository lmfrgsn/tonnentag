import { compactDateToDateOnly, yearInTimeZone } from "../date.ts";
import type {
  Location,
  NormalizedSchedule,
  SourceEvent,
  SourceSchedule,
  WasteScheduleSource,
} from "../domain.ts";
import { normalizeSourceSchedule, normalizeWhitespace } from "../normalize.ts";

const ENDPOINT = "https://www.rhein-lahn-kreis-abfallwirtschaft.de/abfuhr_export.php";

function unescapeIcsText(value: string): string {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function propertyValue(lines: string[], property: string): string | undefined {
  const prefix = `${property.toUpperCase()}:`;
  const parameterPrefix = `${property.toUpperCase()};`;
  const line = lines.find((candidate) => {
    const upper = candidate.toUpperCase();
    return upper.startsWith(prefix) || upper.startsWith(parameterPrefix);
  });
  return line?.slice(line.indexOf(":") + 1);
}

export function parseRheinLahnIcs(
  input: string,
  sourceUrl: string,
  fetchedAt = new Date().toISOString(),
): SourceSchedule {
  if (/^\s*<!doctype html|^\s*<html/i.test(input)) {
    throw new Error("Die Quelle lieferte eine HTML-Fehlerseite statt Kalenderdaten.");
  }

  const unfolded = input.replace(/\r?\n[ \t]/g, "");
  if (!/BEGIN:VCALENDAR/i.test(unfolded) || !/END:VCALENDAR/i.test(unfolded)) {
    throw new Error("Die Quelle lieferte keinen vollständigen iCalendar.");
  }

  const lines = unfolded.split(/\r?\n/).map((line) => line.trimEnd());
  const warnings: string[] = [];
  const events: SourceEvent[] = [];
  let eventLines: string[] | undefined;

  for (const line of lines) {
    if (line.toUpperCase() === "BEGIN:VEVENT") {
      eventLines = [];
      continue;
    }
    if (line.toUpperCase() === "END:VEVENT") {
      if (!eventLines) continue;
      const rawDate = propertyValue(eventLines, "DTSTART");
      const rawSummary = propertyValue(eventLines, "SUMMARY");
      const date = rawDate ? compactDateToDateOnly(rawDate) : undefined;
      if (!date || !rawSummary) {
        warnings.push("Ein unvollständiger Kalendereintrag wurde übersprungen.");
      } else {
        events.push({
          date,
          sourceLabel: normalizeWhitespace(unescapeIcsText(rawSummary)),
          locationName: propertyValue(eventLines, "LOCATION")
            ? normalizeWhitespace(unescapeIcsText(propertyValue(eventLines, "LOCATION")!))
            : undefined,
          description: propertyValue(eventLines, "DESCRIPTION")
            ? normalizeWhitespace(unescapeIcsText(propertyValue(eventLines, "DESCRIPTION")!))
            : undefined,
        });
      }
      eventLines = undefined;
      continue;
    }
    eventLines?.push(line);
  }

  if (events.length === 0) {
    throw new Error("Die Quelle enthielt keine verwertbaren Abfuhrtermine.");
  }

  return { events, fetchedAt, sourceUrl, warnings };
}

export function buildRheinLahnIcsUrl(location: Location, year: number): string {
  const url = new URL(ENDPOINT);
  url.searchParams.set("cs", "6615");
  url.searchParams.set("file", "ics");
  url.searchParams.set("gemeinde", location.source.locationId);
  url.searchParams.set("strasse", location.source.streetId ?? "");
  url.searchParams.set("jahr", String(year));
  return url.toString();
}

export class RheinLahnSource implements WasteScheduleSource {
  async fetch(location: Location, now: Date = new Date()): Promise<SourceSchedule> {
    const url = buildRheinLahnIcsUrl(
      location,
      yearInTimeZone(location.timezone, now),
    );
    const response = await fetch(url, {
      headers: { Accept: "text/calendar, text/plain;q=0.9" },
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      throw new Error(`Die Quelle antwortete mit HTTP ${response.status}.`);
    }
    const contentType = response.headers.get("content-type") ?? "";
    const body = await response.text();
    if (contentType.includes("text/html")) {
      throw new Error("Die Quelle lieferte HTML statt Kalenderdaten.");
    }
    return parseRheinLahnIcs(body, url, now.toISOString());
  }

  normalize(source: SourceSchedule, location: Location): NormalizedSchedule {
    return normalizeSourceSchedule(source, location);
  }
}
