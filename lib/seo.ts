import type { Metadata } from "next";
import type { NormalizedSchedule } from "./domain.ts";
import { getSiteUrl } from "./site.ts";
import { formatGermanDate, todayInTimeZone } from "./date.ts";
import { getNextCollectionGroup } from "./schedule.ts";

export const SITE_NAME = "Tonnentag";
export const SITE_DESCRIPTION =
  "Inoffizieller Abfuhrkalender für den Rhein-Lahn-Kreis: Restabfall, Bioabfall, Altpapier und Gelbe Tonne einfach per Postleitzahl finden.";
export const SHARE_IMAGE_PATH = "/opengraph-image";

function absoluteUrl(path: string): string {
  return new URL(path, getSiteUrl()).toString();
}

export function createPageMetadata({
  title,
  description,
  canonicalPath,
  manifestPath,
  jsonPath,
}: {
  title: string;
  description: string;
  canonicalPath: string;
  manifestPath?: string;
  jsonPath?: string;
}): Metadata {
  const socialTitle = `${title} | ${SITE_NAME}`;
  const socialImage = absoluteUrl(SHARE_IMAGE_PATH);
  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
      ...(jsonPath
        ? { types: { "application/json": jsonPath } }
        : {}),
    },
    openGraph: {
      title: socialTitle,
      description,
      url: absoluteUrl(canonicalPath),
      siteName: SITE_NAME,
      locale: "de_DE",
      type: "website",
      images: [{ url: socialImage, width: 1200, height: 630, alt: SITE_NAME }],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [socialImage],
    },
    ...(manifestPath ? { manifest: manifestPath } : {}),
  };
}

const COLLECTION_ORDER = ["residual", "organic", "paper", "yellow"];

function joinGerman(values: readonly string[]): string {
  if (values.length <= 1) return values.join("");
  return `${values.slice(0, -1).join(", ")} und ${values[values.length - 1]}`;
}

/** Waste types that actually appear in this location's calendar. */
export function describeCollectionTypes(schedule: NormalizedSchedule): string {
  const labels = new Map<string, string>();
  for (const collection of schedule.collections) {
    if (collection.type === "unknown") continue;
    labels.set(collection.type, collection.label);
  }
  const ordered = [...labels].sort(
    ([a], [b]) => COLLECTION_ORDER.indexOf(a) - COLLECTION_ORDER.indexOf(b),
  );
  return joinGerman(ordered.map(([, label]) => label));
}

export function describeNextCollection(
  schedule: NormalizedSchedule,
  now: Date = new Date(),
): string | undefined {
  const today = todayInTimeZone(schedule.location.timezone, now);
  const next = getNextCollectionGroup(schedule.collections, today);
  if (!next) return undefined;
  const date = formatGermanDate(next.date, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return `${joinGerman(next.collections.map((collection) => collection.label))} am ${date}`;
}

export function getPlaceName(municipalityName: string, streetName?: string) {
  return streetName ? `${streetName}, ${municipalityName}` : municipalityName;
}

export function createScheduleMetadata({
  schedule,
  municipalityName,
  postalCode,
  streetName,
  canonicalPath,
  manifestPath,
  now = new Date(),
}: {
  now?: Date;
  schedule: NormalizedSchedule;
  municipalityName: string;
  postalCode: string;
  streetName?: string;
  canonicalPath: string;
  manifestPath: string;
}): Metadata {
  const place = getPlaceName(municipalityName, streetName);
  const title = streetName
    ? `Abfuhrtermine ${streetName}, ${municipalityName}`
    : `Abfuhrtermine ${municipalityName} (${postalCode})`;
  const next = describeNextCollection(schedule, now);
  const types = describeCollectionTypes(schedule) || "alle Tonnen";
  // The calendar can span two years; name the one the next collection is in.
  const year = getNextCollectionGroup(
    schedule.collections,
    todayInTimeZone(schedule.location.timezone, now),
  )?.date.slice(0, 4);
  // Only mention a date while one is still ahead. Once the calendar has run
  // out (e.g. after 31 December without a new snapshot), say so plainly
  // instead of advertising a past year's calendar.
  const description = next
    ? `Nächste Abfuhr ${streetName ? "für" : "in"} ${place}: ${next}. Inoffizieller Abfallkalender${year ? ` ${year}` : ""} für ${types} im Rhein-Lahn-Kreis.`
    : `Inoffizieller Abfallkalender für ${place} (${postalCode}) im Rhein-Lahn-Kreis. Für diesen Ort liegen derzeit keine weiteren Abfuhrtermine vor.`;
  return createPageMetadata({
    title,
    description,
    canonicalPath,
    manifestPath,
    jsonPath: `${canonicalPath}.json`,
  });
}

export function createStreetChoiceMetadata({
  municipalityName,
  postalCode,
  streetCount,
  canonicalPath,
}: {
  municipalityName: string;
  postalCode: string;
  streetCount: number;
  canonicalPath: string;
}): Metadata {
  return createPageMetadata({
    title: `Müllabfuhr & Abfallkalender ${municipalityName} (${postalCode})`,
    description: `Die Abfuhrtermine in ${municipalityName} unterscheiden sich je nach Straße. Wähle eine von ${streetCount} Straßen und Ortsteilen und sieh die Termine für Restabfall, Bioabfall, Altpapier und Gelbe Tonne.`,
    canonicalPath,
  });
}

export function createMunicipalityChoiceMetadata({
  postalCode,
  municipalityNames,
}: {
  postalCode: string;
  municipalityNames: readonly string[];
}): Metadata {
  const shown = municipalityNames.slice(0, 3);
  const rest = municipalityNames.length - shown.length;
  const names = rest > 0
    ? `${shown.join(", ")} und ${rest} ${rest === 1 ? "weiterer Ort" : "weitere Orte"}`
    : joinGerman(shown);
  return createPageMetadata({
    title: `Abfuhrtermine ${postalCode}: ${names}`,
    description: `Die Postleitzahl ${postalCode} umfasst ${municipalityNames.length} Orte im Rhein-Lahn-Kreis: ${joinGerman(municipalityNames)}. Ort auswählen und die Abfuhrtermine sehen.`,
    canonicalPath: `/${postalCode}`,
  });
}

export type Breadcrumb = { name: string; path: string };

export function createBreadcrumbJsonLd(items: readonly Breadcrumb[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function createWebsiteJsonLd() {
  const url = absoluteUrl("/");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${url}#website`,
        name: SITE_NAME,
        url,
        description: SITE_DESCRIPTION,
        inLanguage: "de-DE",
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${url}#application`,
        name: SITE_NAME,
        url,
        description: SITE_DESCRIPTION,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        isAccessibleForFree: true,
        inLanguage: "de-DE",
        areaServed: {
          "@type": "AdministrativeArea",
          name: "Rhein-Lahn-Kreis",
        },
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "EUR",
        },
      },
    ],
  };
}

export function createScheduleJsonLd(
  schedule: NormalizedSchedule,
  canonicalPath: string,
  breadcrumbs: readonly Breadcrumb[] = [],
) {
  const { location } = schedule;
  const pageUrl = absoluteUrl(canonicalPath);
  const datasetId = `${pageUrl}#dataset`;
  const streetName = location.street?.name;
  const place = streetName
    ? `${streetName} in ${location.name}`
    : location.name;
  const dates = schedule.collections.map((collection) => collection.date);
  const temporalCoverage = dates.length > 0
    ? `${dates[0]}/${dates[dates.length - 1]}`
    : undefined;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: `Abfuhrtermine ${place} (${location.postalCode})`,
        description: `Inoffizieller Abfuhrkalender für ${place} im Rhein-Lahn-Kreis.`,
        inLanguage: "de-DE",
        isPartOf: { "@id": `${absoluteUrl("/")}#website` },
        mainEntity: { "@id": datasetId },
        ...(breadcrumbs.length > 1
          ? { breadcrumb: createBreadcrumbJsonLd(breadcrumbs) }
          : {}),
      },
      {
        "@type": "Dataset",
        "@id": datasetId,
        identifier: location.id,
        name: `Abfuhrtermine ${place} (${location.postalCode})`,
        description: `Inoffiziell aufbereitete Termine für Restabfall, Bioabfall, Altpapier und Gelbe Tonne in ${place}.`,
        url: pageUrl,
        inLanguage: "de-DE",
        ...(temporalCoverage ? { temporalCoverage } : {}),
        dateModified: schedule.meta.fetchedAt,
        spatialCoverage: {
          "@type": "Place",
          name: place,
          address: {
            "@type": "PostalAddress",
            addressLocality: location.name,
            postalCode: location.postalCode,
            addressRegion: location.state,
            addressCountry: location.countryCode,
            ...(streetName ? { streetAddress: streetName } : {}),
          },
        },
        creator: {
          "@type": "Organization",
          name: location.source.provider,
          url: location.source.url,
        },
        isBasedOn: schedule.meta.sourceUrl,
        distribution: [
          {
            "@type": "DataDownload",
            name: "Nächste Leerung",
            encodingFormat: "application/json",
            contentUrl: absoluteUrl(`${canonicalPath}/next.json`),
          },
          {
            "@type": "DataDownload",
            name: "Vollständiger Abfuhrkalender",
            encodingFormat: "application/json",
            contentUrl: absoluteUrl(`${canonicalPath}.json`),
          },
        ],
      },
    ],
  };
}
