import Link from "next/link";
import {
  getMunicipalitiesByPostcode,
  getMunicipalityPath,
  getAreaPath,
  groupStreetsByInitial,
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

  const sorted = [...municipalities].sort((a, b) => a.name.localeCompare(b.name, "de"));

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

      <nav className="area-index" aria-labelledby="area-index-title">
        <h2 id="area-index-title">Orte mit der Postleitzahl {postalCode}</h2>
        <ul className="area-index__list">
          {sorted.map((municipality) => (
            <li key={municipality.id}>
              <Link href={getMunicipalityPath(municipality)} prefetch={false}>
                Abfuhrtermine {municipality.name}
              </Link>
            </li>
          ))}
        </ul>
        <p className="area-index__more">
          <Link href="/orte">Alle Orte im Rhein-Lahn-Kreis</Link>
        </p>
      </nav>
    </main>
  );
}

export function StreetSelector({
  municipality,
}: {
  municipality: DistrictMunicipality;
}) {
  const hasMunicipalityChoice = getMunicipalitiesByPostcode(municipality.postalCode).length > 1;
  const groups = groupStreetsByInitial(municipality.streets);

  return (
    <main id="main-content" className="choice-page">
      <section className="choice-card" aria-labelledby="choice-title">
        <p className="choice-eyebrow">{municipality.postalCode} · {municipality.name}</p>
        <h1 id="choice-title">Welche Straße in {municipality.name}?</h1>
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

      <nav className="area-index" aria-labelledby="area-index-title">
        <h2 id="area-index-title" className="sr-only">
          Alle Straßen in {municipality.name}
        </h2>
        {/* Collapsed by default so the chooser stays the focus; the links stay
            in the server-rendered HTML for crawlers and keyboard users. */}
        <details className="area-index__details">
          <summary>
            Alle {municipality.streets.length} Straßen in {municipality.name} anzeigen
          </summary>
          {groups.map(({ initial, streets }) => (
            <section className="area-index__group" key={initial} aria-label={initial}>
              <h3>{initial}</h3>
              <ul className="area-index__list">
                {streets.map((street) => (
                  <li key={street.id}>
                    <Link href={getAreaPath(municipality, street)} prefetch={false}>
                      {street.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </details>
        <p className="area-index__more">
          <Link href="/orte">Alle Orte im Rhein-Lahn-Kreis</Link>
        </p>
      </nav>
    </main>
  );
}
