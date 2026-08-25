import type { MetadataRoute } from "next";
import type { CollectionType } from "./domain.ts";

type ManifestOptions = {
  name?: string;
  shortName?: string;
  startUrl?: string;
  type?: CollectionType;
};

export function createWebManifest({
  name = "Tonnentag",
  shortName = "Tonnentag",
  startUrl = "/",
  type,
}: ManifestOptions = {}): MetadataRoute.Manifest {
  const tone = type ?? "default";
  const icons: MetadataRoute.Manifest["icons"] = [192, 512].flatMap((size) => [
    {
      src: `/app-icons/${tone}/${size}`,
      sizes: `${size}x${size}`,
      type: "image/png",
      purpose: "any",
    },
    {
      src: `/app-icons/${tone}/${size}`,
      sizes: `${size}x${size}`,
      type: "image/png",
      purpose: "maskable",
    },
  ]);

  return {
    name,
    short_name: shortName,
    description: "Abfuhrtermine einfach finden.",
    start_url: startUrl,
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    lang: "de",
    icons,
  };
}
