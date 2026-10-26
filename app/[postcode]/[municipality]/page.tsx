import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StreetSelector } from "../../components/area-selector";
import { ScheduleView } from "../../components/schedule-view";
import { getScheduleByPath } from "@/lib/data.ts";
import { getAreaPath, getMunicipality } from "@/lib/district.ts";
import { createScheduleMetadata, createStreetChoiceMetadata } from "@/lib/seo.ts";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ postcode: string; municipality: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { postcode, municipality: municipalitySlug } = await params;
  const municipality = getMunicipality(postcode, municipalitySlug);
  if (!municipality) return { title: "Ort nicht verfügbar", robots: { index: false } };
  const canonicalPath = getAreaPath(municipality);
  if (municipality.streets.length > 0) {
    return createStreetChoiceMetadata({
      municipalityName: municipality.name,
      postalCode: municipality.postalCode,
      streetCount: municipality.streets.length,
      canonicalPath,
    });
  }
  const schedule = await getScheduleByPath(postcode, municipalitySlug);
  if (!schedule) return { title: "Ort nicht verfügbar", robots: { index: false } };
  return createScheduleMetadata({
    schedule,
    municipalityName: municipality.name,
    postalCode: municipality.postalCode,
    canonicalPath,
    manifestPath: `${canonicalPath}/manifest.webmanifest`,
  });
}

export default async function MunicipalityPage({ params }: Props) {
  const { postcode, municipality: municipalitySlug } = await params;
  const municipality = getMunicipality(postcode, municipalitySlug);
  if (!municipality) notFound();

  if (municipality.streets.length > 0) {
    return <StreetSelector municipality={municipality} />;
  }

  const schedule = await getScheduleByPath(postcode, municipalitySlug);
  if (!schedule) notFound();
  return <ScheduleView schedule={schedule} canonicalPath={getAreaPath(municipality)} />;
}
