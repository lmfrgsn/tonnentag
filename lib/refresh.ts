import type { Location, WasteScheduleSource } from "./domain.ts";
import type { ScheduleStore } from "./storage.ts";
import { scheduleContentSignature } from "./storage.ts";
import { validateSchedule, validateSourceLocation } from "./validation.ts";

export type RefreshResult = {
  attempted: number;
  updated: number;
  unchanged: number;
  failures: Array<{ postalCode: string; error: string }>;
  warnings: Array<{ postalCode: string; warning: string }>;
  refreshedAt: string;
};

export async function refreshSchedules({
  locations,
  source,
  store,
  now = new Date(),
}: {
  locations: readonly Location[];
  source: WasteScheduleSource;
  store: ScheduleStore;
  now?: Date;
}): Promise<RefreshResult> {
  const result: RefreshResult = {
    attempted: locations.length,
    updated: 0,
    unchanged: 0,
    failures: [],
    warnings: [],
    refreshedAt: now.toISOString(),
  };

  let cursor = 0;
  async function worker() {
    while (cursor < locations.length) {
      const location = locations[cursor++];
      try {
        const previous = await store.get(location.id);
        const sourceSchedule = await source.fetch(location, now);
        validateSourceLocation(sourceSchedule, location);
        const normalized = source.normalize(sourceSchedule, location);
        validateSchedule(normalized, previous, now);

        for (const warning of sourceSchedule.warnings) {
          result.warnings.push({ postalCode: location.postalCode, warning });
        }

        const changed =
          !previous ||
          scheduleContentSignature(previous) !== scheduleContentSignature(normalized);
        await store.put(normalized);
        if (changed) result.updated += 1;
        else result.unchanged += 1;
      } catch (error) {
        result.failures.push({
          postalCode: location.postalCode,
          error: error instanceof Error ? error.message : "Unbekannter Fehler",
        });
      }
      if (locations.length > 20) {
        await new Promise((resolveDelay) => setTimeout(resolveDelay, 75));
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(4, Math.max(1, locations.length)) }, worker),
  );

  return result;
}
