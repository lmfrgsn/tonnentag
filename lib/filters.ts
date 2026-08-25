import { isDateOnly } from "./date.ts";
import type { CollectionType, NormalizedSchedule } from "./domain.ts";

const filterTypes: CollectionType[] = ["residual", "organic", "paper", "yellow"];

export type ScheduleFilters = {
  from?: string;
  to?: string;
  type?: CollectionType;
};

export function parseScheduleFilters(searchParams: URLSearchParams): ScheduleFilters {
  const from = searchParams.get("from") ?? undefined;
  const to = searchParams.get("to") ?? undefined;
  const type = searchParams.get("type") ?? undefined;

  for (const key of searchParams.keys()) {
    if (!["from", "to", "type"].includes(key)) {
      throw new Error(`Unbekannter Filter: ${key}`);
    }
  }
  if (from && !isDateOnly(from)) throw new Error("'from' muss YYYY-MM-DD entsprechen.");
  if (to && !isDateOnly(to)) throw new Error("'to' muss YYYY-MM-DD entsprechen.");
  if (from && to && from > to) throw new Error("'from' darf nicht nach 'to' liegen.");
  if (type && !filterTypes.includes(type as CollectionType)) {
    throw new Error("'type' muss residual, organic, paper oder yellow sein.");
  }

  return { from, to, type: type as CollectionType | undefined };
}

export function filterSchedule(
  schedule: NormalizedSchedule,
  filters: ScheduleFilters,
): NormalizedSchedule {
  return {
    ...schedule,
    collections: schedule.collections.filter(
      (collection) =>
        (!filters.from || collection.date >= filters.from) &&
        (!filters.to || collection.date <= filters.to) &&
        (!filters.type || collection.type === filters.type),
    ),
  };
}

