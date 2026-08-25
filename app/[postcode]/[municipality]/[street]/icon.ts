import { binIconResponse } from "@/lib/bin-icon.ts";
import { getScheduleByPath } from "@/lib/data.ts";
import { getNextCollectionType } from "@/lib/next-collection.ts";

export const dynamic = "force-dynamic";
export const size = { width: 32, height: 32 };
export const contentType = "image/svg+xml";

export default async function Icon({
  params,
}: {
  params: Promise<{ postcode: string; municipality: string; street: string }>;
}) {
  const { postcode, municipality, street } = await params;
  const schedule = await getScheduleByPath(postcode, municipality, street);
  return binIconResponse(schedule ? getNextCollectionType(schedule) : undefined);
}
