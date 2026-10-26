import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScheduleView } from "../../../components/schedule-view";
import { getScheduleByPath } from "@/lib/data.ts";
import { getAreaPath, getMunicipality, getStreet } from "@/lib/district.ts";
import { createScheduleMetadata } from "@/lib/seo.ts";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ postcode: string; municipality: string; street: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { postcode, municipality: municipalitySlug, street: streetSlug } = await params;
  const municipality = getMunicipality(postcode, municipalitySlug);
  const street = municipality ? getStreet(municipality, streetSlug) : undefined;
  if (!municipality || !street) {
    return { title: "Straße nicht verfügbar", robots: { index: false } };
  }
  const canonicalPath = getAreaPath(municipality, street);
  const schedule = await getScheduleByPath(postcode, municipalitySlug, streetSlug);
  if (!schedule) return { title: "Straße nicht verfügbar", robots: { index: false } };
  return createScheduleMetadata({
    schedule,
    municipalityName: municipality.name,
    postalCode: municipality.postalCode,
    streetName: street.name,
    canonicalPath,
    manifestPath: `${canonicalPath}/manifest.webmanifest`,
  });
}

export default async function StreetPage({ params }: Props) {
  const { postcode, municipality: municipalitySlug, street: streetSlug } = await params;
  const municipality = getMunicipality(postcode, municipalitySlug);
  const street = municipality ? getStreet(municipality, streetSlug) : undefined;
  if (!municipality || !street) notFound();
  const schedule = await getScheduleByPath(postcode, municipalitySlug, streetSlug);
  if (!schedule) notFound();
  return <ScheduleView schedule={schedule} canonicalPath={getAreaPath(municipality, street)} />;
}
