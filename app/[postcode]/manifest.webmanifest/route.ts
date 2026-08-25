import { getScheduleByPostalCode } from "@/lib/data.ts";
import { getNextCollectionType } from "@/lib/next-collection.ts";
import { createWebManifest } from "@/lib/web-manifest.ts";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ postcode: string }> };

export async function GET(_request: Request, { params }: Props) {
  const { postcode } = await params;
  const schedule = await getScheduleByPostalCode(postcode);

  if (!schedule) {
    return Response.json({ error: "Ort nicht verfügbar" }, { status: 404 });
  }

  return Response.json(
    createWebManifest({
      name: `Tonnentag – ${schedule.location.name}`,
      shortName: schedule.location.name,
      startUrl: `/${postcode}`,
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
