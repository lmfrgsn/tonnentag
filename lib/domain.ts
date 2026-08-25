export type CollectionType =
  | "residual"
  | "organic"
  | "paper"
  | "yellow"
  | "unknown";

export type Location = {
  id: string;
  name: string;
  slug?: string;
  postalCode: string;
  state: string;
  district: string;
  countryCode: "DE";
  timezone: "Europe/Berlin";
  street?: {
    id: string;
    name: string;
    slug: string;
  };
  source: {
    provider: string;
    locationId: string;
    streetId?: string;
    url: string;
  };
};

export type Collection = {
  id: string;
  date: string;
  type: CollectionType;
  label: string;
  sourceLabel: string;
};

export type NormalizedSchedule = {
  schemaVersion: 1;
  location: Location;
  collections: Collection[];
  meta: {
    fetchedAt: string;
    sourceUpdatedAt?: string;
    sourceUrl: string;
    stale: boolean;
  };
};

export type SourceEvent = {
  date: string;
  sourceLabel: string;
  locationName?: string;
  description?: string;
};

export type SourceSchedule = {
  events: SourceEvent[];
  fetchedAt: string;
  sourceUrl: string;
  warnings: string[];
};

export interface WasteScheduleSource {
  fetch(location: Location, now?: Date): Promise<SourceSchedule>;
  normalize(source: SourceSchedule, location: Location): NormalizedSchedule;
}
