import { todayInTimeZone } from "./date.ts";
import type { CollectionType, NormalizedSchedule } from "./domain.ts";
import { getNextCollectionGroup } from "./schedule.ts";

export function getNextCollectionType(
  schedule: NormalizedSchedule,
  now: Date = new Date(),
): CollectionType | undefined {
  const today = todayInTimeZone(schedule.location.timezone, now);
  return getNextCollectionGroup(schedule.collections, today)?.collections[0]?.type;
}
