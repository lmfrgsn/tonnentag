import { getScheduleByPostalCode } from "@/lib/data.ts";
import { homeScreenIconResponse } from "@/lib/home-screen-icon.tsx";
import { getNextCollectionType } from "@/lib/next-collection.ts";

export const dynamic = "force-dynamic";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

type Props = { params: Promise<{ postcode: string }> };

export default async function AppleIcon({ params }: Props) {
  const { postcode } = await params;
  const schedule = await getScheduleByPostalCode(postcode);
  const type = schedule ? getNextCollectionType(schedule) : undefined;

  return homeScreenIconResponse(
    type,
    size.width,
    "public, max-age=0, must-revalidate",
  );
}
