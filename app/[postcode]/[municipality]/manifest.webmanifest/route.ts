import { getScheduleByPath } from "@/lib/data.ts";
import { getAreaPath, getMunicipality } from "@/lib/district.ts";
import { getNextCollectionType } from "@/lib/next-collection.ts";
import { createWebManifest } from "@/lib/web-manifest.ts";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ postcode: string; municipality: string }> },
) {
  const { postcode, municipality: municipalitySlug } = await params;
  const municipality = getMunicipality(postcode, municipalitySlug);
  const schedule = await getScheduleByPath(postcode, municipalitySlug);
  if (!municipality || !schedule) {
    return Response.json({ error: "Ort nicht verfügbar" }, { status: 404 });
  }
  return Response.json(
    createWebManifest({
      name: `Tonnentag – ${municipality.name}`,
      shortName: municipality.name,
      startUrl: getAreaPath(municipality),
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
