import { getScheduleByPath } from "@/lib/data.ts";
import { homeScreenIconResponse } from "@/lib/home-screen-icon.tsx";
import { getNextCollectionType } from "@/lib/next-collection.ts";

export const dynamic = "force-dynamic";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon({
  params,
}: {
  params: Promise<{ postcode: string; municipality: string; street: string }>;
}) {
  const { postcode, municipality, street } = await params;
  const schedule = await getScheduleByPath(postcode, municipality, street);
  return homeScreenIconResponse(
    schedule ? getNextCollectionType(schedule) : undefined,
    size.width,
    "public, max-age=0, must-revalidate",
  );
}
