import { getScheduleByPath } from "@/lib/data.ts";
import {
  fullScheduleResponse,
  publicJsonOptions,
  unsupportedPostcodeResponse,
} from "@/lib/public-api.ts";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ postcode: string; municipality: string; street: string }> },
) {
  const { postcode, municipality, street } = await params;
  const schedule = await getScheduleByPath(postcode, municipality, street);
  return schedule
    ? fullScheduleResponse(request, schedule)
    : unsupportedPostcodeResponse();
}

export const OPTIONS = publicJsonOptions;
