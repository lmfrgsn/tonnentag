import type { MetadataRoute } from "next";
import { createWebManifest } from "@/lib/web-manifest.ts";

export default function manifest(): MetadataRoute.Manifest {
  return createWebManifest();
}
