import { differenceInCalendarDays, isDateOnly, todayInTimeZone } from "./date.ts";
import type { Location, NormalizedSchedule, SourceSchedule } from "./domain.ts";

export function validateSourceLocation(source: SourceSchedule, location: Location): void {
  const returnedLocations = new Set(
    source.events.map((event) => event.locationName).filter(Boolean),
  );
  const expectedLocation = location.street
    ? `${location.name} - ${location.street.name}`
    : location.name;
  if (
    returnedLocations.size > 0 &&
    [...returnedLocations].some((name) => name !== expectedLocation)
  ) {
    throw new Error(
      `Die Quelle lieferte Termine für einen anderen Ort: ${[...returnedLocations].join(", ")}.`,
    );
  }
}

export function validateSchedule(
  schedule: NormalizedSchedule,
  previous?: NormalizedSchedule,
  now: Date = new Date(),
): void {
  if (schedule.collections.length === 0) {
    throw new Error("Der normalisierte Kalender enthält keine Termine.");
  }
  if (schedule.collections.some((collection) => !isDateOnly(collection.date))) {
    throw new Error("Der normalisierte Kalender enthält ein ungültiges Datum.");
  }

  // A calendar with nothing left to come is no use, however recent it once was.
  const today = todayInTimeZone(schedule.location.timezone, now);
  const newestDate = schedule.collections.at(-1)!.date;
  if (differenceInCalendarDays(newestDate, today) < 0) {
    throw new Error("Die Quelle enthält keine kommenden Termine.");
  }

  // Compare per year and bin, so losing one bin is caught even when the total barely moves.
  // A past year may drop out (the source archives only so far back); this year and later may not.
  // Only the four bins are compared: `unknown` entries (e.g. hazardous waste) come and go by design.
  if (previous) {
    const before = countByYearAndType(previous);
    const after = countByYearAndType(schedule);
    const thisYear = today.slice(0, 4);
    for (const [key, count] of before) {
      const [year, type] = key.split(" ");
      if (type === "unknown" || year < thisYear || count < 6) continue;
      const current = after.get(key) ?? 0;
      if (current < count * 0.6) {
        throw new Error(`Die Termine für ${key} sind unerwartet von ${count} auf ${current} gefallen.`);
      }
    }
  }
}

function countByYearAndType(schedule: NormalizedSchedule): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { date, type } of schedule.collections) {
    const key = `${date.slice(0, 4)} ${type}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}
