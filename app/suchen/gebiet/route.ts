import { redirect } from "next/navigation";
import { getAreaPath, getMunicipality, getStreet } from "@/lib/district.ts";

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const postalCode = params.get("plz")?.trim() ?? "";
  const municipalitySlug = params.get("ort")?.trim() ?? "";
  const streetSlug = params.get("strasse")?.trim() ?? "";
  if (!/^\d{5}$/.test(postalCode)) redirect("/?error=postcode");

  const municipality = getMunicipality(postalCode, municipalitySlug);
  if (!municipality) redirect(`/${postalCode}`);
  if (municipality.streets.length === 0) redirect(getAreaPath(municipality));
  if (!streetSlug) redirect(getAreaPath(municipality));

  const street = getStreet(municipality, streetSlug);
  if (!street) redirect(getAreaPath(municipality));
  redirect(getAreaPath(municipality, street));
}
