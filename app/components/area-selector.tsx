import Link from "next/link";
import {
  getMunicipalitiesByPostcode,
  type DistrictMunicipality,
} from "@/lib/district.ts";

export function MunicipalitySelector({
  postalCode,
  municipalities,
}: {
  postalCode: string;
  municipalities: readonly DistrictMunicipality[];
}) {
  if (municipalities.length === 1 && municipalities[0].streets.length > 0) {
    return <StreetSelector municipality={municipalities[0]} />;
  }

  return (
    <main id="main-content" className="choice-page">
      <section className="choice-card" aria-labelledby="choice-title">
        <p className="choice-eyebrow">{postalCode}</p>
        <h1 id="choice-title">Welcher Ort ist gemeint?</h1>
        <p className="choice-copy">
          Diese Postleitzahl gehört zu mehreren Gemeinden im Rhein-Lahn-Kreis.
        </p>
        <form action="/suchen/gebiet" method="get" className="choice-form">
          <input type="hidden" name="plz" value={postalCode} />
          <label htmlFor="municipality">Ort</label>
          <select id="municipality" name="ort" required defaultValue="">
            <option value="" disabled>Ort auswählen</option>
            {municipalities.map((municipality) => (
              <option key={municipality.id} value={municipality.slug}>
                {municipality.name}
              </option>
            ))}
          </select>
          <button type="submit">Weiter</button>
        </form>
        <Link className="choice-back" href="/">Andere Postleitzahl</Link>
      </section>
    </main>
  );
}

export function StreetSelector({
  municipality,
}: {
  municipality: DistrictMunicipality;
}) {
  const hasMunicipalityChoice = getMunicipalitiesByPostcode(municipality.postalCode).length > 1;

  return (
    <main id="main-content" className="choice-page">
      <section className="choice-card" aria-labelledby="choice-title">
        <p className="choice-eyebrow">{municipality.postalCode} · {municipality.name}</p>
        <h1 id="choice-title">Welche Straße?</h1>
        <p className="choice-copy">
          Die Leerungstage unterscheiden sich innerhalb des Ortes.
        </p>
        <form action="/suchen/gebiet" method="get" className="choice-form">
          <input type="hidden" name="plz" value={municipality.postalCode} />
          <input type="hidden" name="ort" value={municipality.slug} />
          <label htmlFor="street">Straße oder Ortsteil</label>
          <select id="street" name="strasse" required defaultValue="">
            <option value="" disabled>Straße auswählen</option>
            {municipality.streets.map((street) => (
              <option key={street.id} value={street.slug}>
                {street.name}
              </option>
            ))}
          </select>
          <button type="submit">Termine anzeigen</button>
        </form>
        <Link
          className="choice-back"
          href={hasMunicipalityChoice ? `/${municipality.postalCode}` : "/"}
        >
          {hasMunicipalityChoice ? "Zurück zur Ortsauswahl" : "Andere Postleitzahl"}
        </Link>
      </section>
    </main>
  );
}
