import type { NormalizedSchedule } from "./domain.ts";

export interface ScheduleStore {
  get(locationId: string): Promise<NormalizedSchedule | undefined>;
  put(schedule: NormalizedSchedule): Promise<void>;
}

function cloneSchedule(schedule: NormalizedSchedule): NormalizedSchedule {
  return structuredClone(schedule);
}

export class MemoryScheduleStore implements ScheduleStore {
  private readonly schedules = new Map<string, NormalizedSchedule>();

  constructor(initialSchedules: NormalizedSchedule[] = []) {
    for (const schedule of initialSchedules) {
      this.schedules.set(schedule.location.id, cloneSchedule(schedule));
    }
  }

  async get(locationId: string): Promise<NormalizedSchedule | undefined> {
    const schedule = this.schedules.get(locationId);
    return schedule ? cloneSchedule(schedule) : undefined;
  }

  async put(schedule: NormalizedSchedule): Promise<void> {
    this.schedules.set(schedule.location.id, cloneSchedule(schedule));
  }
}

export function scheduleContentSignature(schedule: NormalizedSchedule): string {
  return JSON.stringify({
    schemaVersion: schedule.schemaVersion,
    location: schedule.location,
    collections: schedule.collections,
    sourceUrl: schedule.meta.sourceUrl,
  });
}

