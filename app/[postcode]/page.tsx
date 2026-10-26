import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MunicipalitySelector } from "../components/area-selector";
import { ScheduleView } from "../components/schedule-view";
import { getScheduleByPostalCode } from "@/lib/data.ts";
import {
  getCanonicalPostcodePath,
  getMunicipalitiesByPostcode,
} from "@/lib/district.ts";
import {
  createMunicipalityChoiceMetadata,
  createScheduleMetadata,
  createStreetChoiceMetadata,
} from "@/lib/seo.ts";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ postcode: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { postcode } = await params;
  const municipalities = getMunicipalitiesByPostcode(postcode);
  if (municipalities.length === 0) {
    return { title: "Ort noch nicht verfügbar", robots: { index: false } };
  }

  const schedule = await getScheduleByPostalCode(postcode);
  if (schedule) {
    return createScheduleMetadata({
      schedule,
      municipalityName: schedule.location.name,
      postalCode: schedule.location.postalCode,
      canonicalPath: `/${postcode}`,
      manifestPath: `/${postcode}/manifest.webmanifest`,
    });
  }

  // A single municipality that needs a street choice: /56112 shows the same
  // selector as /56112/lahnstein, so the municipality URL is canonical.
  if (municipalities.length === 1) {
    const [municipality] = municipalities;
    return createStreetChoiceMetadata({
      municipalityName: municipality.name,
      postalCode: municipality.postalCode,
      streetCount: municipality.streets.length,
      canonicalPath: getCanonicalPostcodePath(postcode),
    });
  }

  return createMunicipalityChoiceMetadata({
    postalCode: postcode,
    municipalityNames: [...municipalities]
      .map((municipality) => municipality.name)
      .sort((a, b) => a.localeCompare(b, "de")),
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
