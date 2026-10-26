import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site.ts";
import { getAllIndexablePaths } from "@/lib/district.ts";

// No `lastModified`: the snapshot's fetchedAt changes on every refresh run,
// even when the collection dates do not, so it would not be a truthful lastmod.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = getSiteUrl().toString().replace(/\/$/, "");
  return [
    { url: base, changeFrequency: "monthly", priority: 1 },
    { url: `${base}/orte`, changeFrequency: "monthly", priority: 0.9 },
    ...getAllIndexablePaths().map((path) => ({
      url: `${base}${path}`,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
