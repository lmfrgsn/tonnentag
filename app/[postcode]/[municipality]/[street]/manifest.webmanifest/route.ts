import { getScheduleByPath } from "@/lib/data.ts";
import { getAreaPath, getMunicipality, getStreet } from "@/lib/district.ts";
import { getNextCollectionType } from "@/lib/next-collection.ts";
import { createWebManifest } from "@/lib/web-manifest.ts";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ postcode: string; municipality: string; street: string }> },
) {
  const { postcode, municipality: municipalitySlug, street: streetSlug } = await params;
  const municipality = getMunicipality(postcode, municipalitySlug);
  const street = municipality ? getStreet(municipality, streetSlug) : undefined;
  const schedule = await getScheduleByPath(postcode, municipalitySlug, streetSlug);
  if (!municipality || !street || !schedule) {
    return Response.json({ error: "Ort nicht verfügbar" }, { status: 404 });
  }
  return Response.json(
    createWebManifest({
      name: `Tonnentag – ${municipality.name}, ${street.name}`,
      shortName: municipality.name,
      startUrl: getAreaPath(municipality, street),
      type: getNextCollectionType(schedule),
    }),
    {
      headers: {
        "Cache-Control": "public, max-age=0, must-revalidate",
        "Content-Type": "application/manifest+json",
      },
    },
  );
}
