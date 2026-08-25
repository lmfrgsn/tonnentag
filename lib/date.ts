const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDateOnly(value: string): boolean {
  const match = DATE_ONLY_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function compactDateToDateOnly(value: string): string | undefined {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(value.trim());
  if (!match) return undefined;
  const date = `${match[1]}-${match[2]}-${match[3]}`;
  return isDateOnly(date) ? date : undefined;
}

export function todayInTimeZone(
  timeZone: string,
  now: Date = new Date(),
): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function yearInTimeZone(timeZone: string, now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en", { timeZone, year: "numeric" }).format(now),
  );
}

export function differenceInCalendarDays(later: string, earlier: string): number {
  if (!isDateOnly(later) || !isDateOnly(earlier)) {
    throw new Error("Kalendertage können nur aus gültigen lokalen Daten berechnet werden.");
  }
  const toUtc = (value: string) => {
    const [year, month, day] = value.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtc(later) - toUtc(earlier)) / 86_400_000);
}

export function formatGermanDate(date: string, options?: Intl.DateTimeFormatOptions) {
  if (!isDateOnly(date)) throw new Error(`Ungültiges lokales Datum: ${date}`);
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "UTC",
    ...options,
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function relativeGermanDate(date: string, today: string): string {
  const difference = differenceInCalendarDays(date, today);
  if (difference === 0) return "Heute";
  if (difference === 1) return "Morgen";
  return difference > 1 ? `In ${difference} Tagen` : "Bereits vorbei";
}
