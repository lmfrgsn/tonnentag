import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MunicipalitySelector } from "../components/area-selector";
import { ScheduleView } from "../components/schedule-view";
import { getScheduleByPostalCode } from "@/lib/data.ts";
import { getMunicipalitiesByPostcode } from "@/lib/district.ts";
import { createPageMetadata, createScheduleMetadata } from "@/lib/seo.ts";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ postcode: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { postcode } = await params;
  const municipalities = getMunicipalitiesByPostcode(postcode);
  if (municipalities.length === 0) {
    return { title: "Ort noch nicht verfügbar", robots: { index: false } };
  }

  const schedule = await getScheduleByPostalCode(postcode);
  if (!schedule) {
    return createPageMetadata({
      title: `Abfuhrtermine ${postcode}`,
      description: `Ort oder Straße für die Postleitzahl ${postcode} auswählen und die Abfuhrtermine im Rhein-Lahn-Kreis sehen.`,
      canonicalPath: `/${postcode}`,
    });
  }

  return createScheduleMetadata({
    municipalityName: schedule.location.name,
    postalCode: schedule.location.postalCode,
    canonicalPath: `/${postcode}`,
    manifestPath: `/${postcode}/manifest.webmanifest`,
  });
}

export default async function PostcodePage({ params }: Props) {
  const { postcode } = await params;
  const municipalities = getMunicipalitiesByPostcode(postcode);
  if (municipalities.length === 0) notFound();

  const schedule = await getScheduleByPostalCode(postcode);
  if (!schedule) {
    return (
      <MunicipalitySelector
        postalCode={postcode}
        municipalities={municipalities}
      />
    );
  }

  return <ScheduleView schedule={schedule} canonicalPath={`/${postcode}`} />;
}
