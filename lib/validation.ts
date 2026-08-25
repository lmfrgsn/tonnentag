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

  const today = todayInTimeZone(schedule.location.timezone, now);
  const newestDate = schedule.collections.at(-1)!.date;
  if (differenceInCalendarDays(today, newestDate) > 400) {
    throw new Error("Alle Termine der Quelle sind unplausibel alt.");
  }

  if (
    previous &&
    previous.collections.length >= 20 &&
    schedule.collections.length < previous.collections.length * 0.6
  ) {
    throw new Error(
      `Die Terminanzahl ist unerwartet von ${previous.collections.length} auf ${schedule.collections.length} gefallen.`,
    );
  }
}
