import { getScheduleByPostalCode } from "@/lib/data.ts";
import { getMunicipalitiesByPostcode } from "@/lib/district.ts";
import {
  publicJsonOptions,
  selectionRequiredResponse,
  trmnlScheduleResponse,
  unsupportedPostcodeResponse,
} from "@/lib/public-api.ts";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ postcode: string }> },
) {
  const { postcode } = await params;
  const schedule = await getScheduleByPostalCode(postcode);
  if (schedule) return trmnlScheduleResponse(schedule);
  if (getMunicipalitiesByPostcode(postcode).length > 0) {
    return selectionRequiredResponse(postcode);
  }
  return unsupportedPostcodeResponse();
}

export const OPTIONS = publicJsonOptions;
