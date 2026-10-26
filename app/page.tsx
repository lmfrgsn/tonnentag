import type { Metadata } from "next";
import { CyclingBins } from "./components/cycling-bins";
import { JsonLd } from "./components/json-ld";
import { PlaceDirectory } from "./components/place-directory";
import { PostcodeForm } from "./components/postcode-form";
import { POSTCODE_LOOKUP } from "@/lib/district.ts";
import { createWebsiteJsonLd } from "@/lib/seo.ts";

export const metadata: Metadata = {
  title: {
    absolute: "Müllabfuhr im Rhein-Lahn-Kreis: Abfuhrtermine per PLZ | Tonnentag",
  },
  alternates: { canonical: "/" },
};

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <>
      <main id="main-content" className="landing">
        <JsonLd data={createWebsiteJsonLd()} />
        <div className="site-shell landing__inner">
          <section className="landing__copy" aria-labelledby="landing-title">
            <h1 id="landing-title">Welche Tonne kommt als Nächstes?</h1>
            <CyclingBins />
            <PostcodeForm lookup={POSTCODE_LOOKUP} error={Boolean(error)} />
            <p className="support-note">
              Verfügbar im <strong>Rhein-Lahn-Kreis</strong>
            </p>
          </section>
        </div>
      </main>
      <PlaceDirectory />
      <footer className="site-footer">
        <span>Feedback &amp; Kontakt:</span>
        <a href="mailto:info@tonnentag.com">info@tonnentag.com</a>
      </footer>
    </>
  );
}
