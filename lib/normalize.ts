import type {
  Collection,
  CollectionType,
  Location,
  NormalizedSchedule,
  SourceSchedule,
} from "./domain.ts";
import { isDateOnly } from "./date.ts";

const labels: Record<CollectionType, string> = {
  residual: "Restabfall",
  organic: "Bioabfall",
  paper: "Altpapier",
  yellow: "Gelbe Tonne",
  unknown: "Weitere Sammlung",
};

const aliases: ReadonlyArray<[RegExp, CollectionType]> = [
  [/^(restabfall|restmüll|hausmüll)$/i, "residual"],
  [/^(bioabfall|biomüll|biotonne)$/i, "organic"],
  [/^(altpapier|papier|papiertonne)$/i, "paper"],
  [/^(gelbe tonne|leichtstoffverpackungen|lvp|gelber sack)$/i, "yellow"],
];

export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function normalizeCollectionType(sourceLabel: string): CollectionType {
  const normalized = normalizeWhitespace(sourceLabel);
  return aliases.find(([pattern]) => pattern.test(normalized))?.[1] ?? "unknown";
}

export function deterministicCollectionId(
  location: Location,
  date: string,
  type: CollectionType,
): string {
  return `${location.id}-${date}-${type}`;
}

export function normalizeSourceSchedule(
  source: SourceSchedule,
  location: Location,
): NormalizedSchedule {
  const deduplicated = new Map<string, Collection>();

  for (const event of source.events) {
    if (!isDateOnly(event.date)) {
      throw new Error(`Ungültiges Datum aus der Quelle: ${event.date}`);
    }
    const sourceLabel = normalizeWhitespace(event.sourceLabel);
    const type = normalizeCollectionType(sourceLabel);
    const id = deterministicCollectionId(location, event.date, type);
    if (!deduplicated.has(id)) {
      deduplicated.set(id, {
        id,
        date: event.date,
        type,
        label: type === "unknown" ? sourceLabel || labels.unknown : labels[type],
        sourceLabel,
      });
    }
  }

  return {
    schemaVersion: 1,
    location,
    collections: [...deduplicated.values()].sort(
      (a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type),
    ),
    meta: {
      fetchedAt: source.fetchedAt,
      sourceUrl: source.sourceUrl,
      stale: false,
    },
  };
}

