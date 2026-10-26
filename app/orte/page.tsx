import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "../components/json-ld";
import {
  MUNICIPALITIES,
  getMunicipalityPath,
  getPostcodeSummaries,
} from "@/lib/district.ts";
import { createBreadcrumbJsonLd, createPageMetadata } from "@/lib/seo.ts";

export const metadata: Metadata = createPageMetadata({
  title: "Alle Orte im Rhein-Lahn-Kreis: Abfuhrtermine nach Postleitzahl",
  description: `Abfuhrtermine für alle ${MUNICIPALITIES.length} Gemeinden und Städte im Rhein-Lahn-Kreis, sortiert nach Postleitzahl – von Lahnstein und Bad Ems bis Diez und Nastätten.`,
  canonicalPath: "/orte",
});

export default function PlacesPage() {
  const summaries = getPostcodeSummaries();
  return (
    <>
      <main id="main-content" className="places-page">
        <JsonLd
          data={{
            "@context": "https://schema.org",
            ...createBreadcrumbJsonLd([
              { name: "Tonnentag", path: "/" },
              { name: "Orte", path: "/orte" },
            ]),
          }}
        />
        <div className="site-shell">
          <p className="choice-eyebrow">
            <Link href="/">Tonnentag</Link> · Rhein-Lahn-Kreis
          </p>
          <h1>Orte im Rhein-Lahn-Kreis</h1>
          <p className="places-page__intro">
            Tonnentag zeigt die Abfuhrtermine für {MUNICIPALITIES.length} Orte
            mit {summaries.length} Postleitzahlen. In Lahnstein, Bad Ems, Diez und
            Diethardt hängen die Termine von der Straße ab.
          </p>
          {summaries.map(({ postalCode, path, municipalities }) => (
            <section className="places-page__postcode" key={postalCode} aria-labelledby={`plz-${postalCode}`}>
              <h2 id={`plz-${postalCode}`}>
                {municipalities.length > 1 ? (
                  <Link href={path} prefetch={false}>{postalCode}</Link>
                ) : (
                  postalCode
                )}
              </h2>
              <ul className="area-index__list">
                {municipalities.map((municipality) => (
                  <li key={municipality.id}>
                    <Link href={getMunicipalityPath(municipality)} prefetch={false}>
                      {municipality.name}
                    </Link>
                    {municipality.streets.length > 0 ? (
                      <span className="places-page__note">
                        {" "}· {municipality.streets.length} Straßen
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <p className="places-page__back">
            <Link href="/">Zur Postleitzahl-Suche</Link>
          </p>
        </div>
      </main>
      <footer className="site-footer">
        <span>Feedback &amp; Kontakt:</span>
        <a href="mailto:info@tonnentag.com">info@tonnentag.com</a>
      </footer>
    </>
  );
}
