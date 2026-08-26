import type { Metadata } from "next";
import type { NormalizedSchedule } from "./domain.ts";
import { getSiteUrl } from "./site.ts";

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

export function createScheduleMetadata({
  municipalityName,
  postalCode,
  streetName,
  canonicalPath,
  manifestPath,
}: {
  municipalityName: string;
  postalCode: string;
  streetName?: string;
  canonicalPath: string;
  manifestPath: string;
}): Metadata {
  const place = streetName
    ? `${streetName} in ${municipalityName}`
    : municipalityName;
  const title = streetName
    ? `Abfuhrtermine ${municipalityName}: ${streetName}`
    : `Abfuhrtermine ${municipalityName} (${postalCode})`;
  return createPageMetadata({
    title,
    description: `Inoffizieller Abfuhrkalender für ${place} (${postalCode}) im Rhein-Lahn-Kreis: Termine für Restabfall, Bioabfall, Altpapier und Gelbe Tonne.`,
    canonicalPath,
    manifestPath,
    jsonPath: `${canonicalPath}.json`,
  });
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
