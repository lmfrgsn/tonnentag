import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site.ts";
import {
  getAllAreaPaths,
  getAllPostcodes,
  getMunicipalityPath,
  MUNICIPALITIES,
} from "@/lib/district.ts";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl().toString().replace(/\/$/, "");
  const paths = new Set([
    ...getAllPostcodes().map((postcode) => `/${postcode}`),
    ...MUNICIPALITIES.filter((municipality) => municipality.streets.length > 0).map(
      getMunicipalityPath,
    ),
    ...getAllAreaPaths(),
  ]);
  return [
    { url: base, changeFrequency: "monthly", priority: 1 },
    ...[...paths].map((path) => ({
      url: `${base}${path}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
