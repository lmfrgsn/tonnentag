import type { Collection } from "./domain.ts";

export type CollectionGroup = {
  date: string;
  collections: Collection[];
};

export function groupCollectionsByDate(
  collections: Collection[],
): CollectionGroup[] {
  const groups = new Map<string, Collection[]>();
  for (const collection of collections) {
    groups.set(collection.date, [
      ...(groups.get(collection.date) ?? []),
      collection,
    ]);
  }
  return [...groups.entries()].map(([date, groupedCollections]) => ({
    date,
    collections: groupedCollections,
  }));
}

export function getNextCollectionGroup(
  collections: Collection[],
  asOf: string,
): CollectionGroup | null {
  const future = collections.filter((collection) => collection.date >= asOf);
  return groupCollectionsByDate(future)[0] ?? null;
}
