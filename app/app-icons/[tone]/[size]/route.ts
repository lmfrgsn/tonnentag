import { BIN_COLORS, isCollectionType } from "@/lib/bin-icon.ts";
import type { CollectionType } from "@/lib/domain.ts";
import { homeScreenIconResponse } from "@/lib/home-screen-icon.tsx";

const supportedSizes = new Set([192, 512]);

type Props = { params: Promise<{ tone: string; size: string }> };

export async function GET(_request: Request, { params }: Props) {
  const { tone, size: sizeParam } = await params;
  const size = Number(sizeParam);
  const isDefault = tone === "default";

  if ((!isDefault && !isCollectionType(tone)) || !supportedSizes.has(size)) {
    return new Response("Not found", { status: 404 });
  }

  const type: CollectionType | undefined = isDefault ? undefined : tone;
  return homeScreenIconResponse(type, size, "public, max-age=31536000, immutable");
}

export function generateStaticParams() {
  const tones = ["default", ...Object.keys(BIN_COLORS)];
  return tones.flatMap((tone) =>
    [...supportedSizes].map((size) => ({ tone, size: String(size) })),
  );
}
