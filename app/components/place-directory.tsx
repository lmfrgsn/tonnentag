import Link from "next/link";
import { MUNICIPALITIES, getPostcodeSummaries } from "@/lib/district.ts";

const NAMES_SHOWN = 3;

/** Compact, crawlable list of all supported postcodes for the homepage. */
export function PlaceDirectory() {
  const summaries = getPostcodeSummaries();
  return (
    <nav className="place-directory" aria-labelledby="place-directory-title">
      <div className="site-shell">
        <h2 id="place-directory-title">Orte im Rhein-Lahn-Kreis</h2>
        <ul className="place-directory__list">
          {summaries.map(({ postalCode, path, municipalities }) => {
            const names = municipalities.slice(0, NAMES_SHOWN).map((m) => m.name);
            const rest = municipalities.length - names.length;
            return (
              <li key={postalCode}>
                <Link href={path} prefetch={false}>
                  <span className="place-directory__postcode">{postalCode}</span>{" "}
                  {names.join(", ")}
                  {rest > 0 ? ` und ${rest} ${rest === 1 ? "weiterer" : "weitere"}` : ""}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="place-directory__more">
          <Link href="/orte">Alle {MUNICIPALITIES.length} Orte und Straßen</Link>
        </p>
      </div>
    </nav>
  );
}
