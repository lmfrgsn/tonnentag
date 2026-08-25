import { binIconResponse } from "@/lib/bin-icon.ts";
import { getScheduleByPostalCode } from "@/lib/data.ts";
import { getNextCollectionType } from "@/lib/next-collection.ts";

export const dynamic = "force-dynamic";
export const size = { width: 32, height: 32 };
export const contentType = "image/svg+xml";

type Props = { params: Promise<{ postcode: string }> };

export default async function Icon({ params }: Props) {
  const { postcode } = await params;
  const schedule = await getScheduleByPostalCode(postcode);

  if (!schedule) return binIconResponse();

  return binIconResponse(getNextCollectionType(schedule));
}
