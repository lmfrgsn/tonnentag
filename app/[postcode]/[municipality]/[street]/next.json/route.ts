import { getScheduleByPath } from "@/lib/data.ts";
import {
  nextScheduleResponse,
  publicJsonOptions,
  unsupportedPostcodeResponse,
} from "@/lib/public-api.ts";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ postcode: string; municipality: string; street: string }> },
) {
  const { postcode, municipality, street } = await params;
  const schedule = await getScheduleByPath(postcode, municipality, street);
  return schedule ? nextScheduleResponse(schedule) : unsupportedPostcodeResponse();
}

export const OPTIONS = publicJsonOptions;
