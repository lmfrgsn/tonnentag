import {
  DISTRICT_REGISTRY,
  getAllAreaPaths,
  getAllPostcodes,
} from "@/lib/district.ts";
import { getSiteUrl } from "@/lib/site.ts";

export function GET() {
  const base = getSiteUrl().toString().replace(/\/$/, "");
  const municipalities = DISTRICT_REGISTRY.municipalities;
  const selectionNames = municipalities
    .filter((municipality) => municipality.streets.length > 0)
    .map((municipality) => municipality.name)
    .join(", ");
  const body = `# Tonnentag

Tonnentag ist ein inoffizieller Dienst für Abfuhrtermine im Rhein-Lahn-Kreis. Die Daten stammen von der Rhein-Lahn-Kreis Abfallwirtschaft. Tonnentag ist nicht mit der Rhein-Lahn-Kreis Abfallwirtschaft verbunden. Eine bundesweite Abdeckung wird nicht angeboten.

## Abdeckung

Unterstützt werden ${municipalities.length} Gemeinden und Städte, ${getAllPostcodes().length} Postleitzahlen und ${getAllAreaPaths().length} konkrete Abfuhrgebiete im Rhein-Lahn-Kreis. ${selectionNames} benötigen zusätzlich eine Straßen- oder Ortsteilauswahl.

## Orts- und URL-Verzeichnis

Verzeichnis aller unterstützten Gemeinden, Straßen beziehungsweise Ortsteile und ihrer kanonischen URLs:
${base}/rhein-lahn-kreis.json

Dieses Verzeichnis ist der Einstiegspunkt für Agents. Jeder konkrete Eintrag enthält:
- path: menschliche Ansicht
- nextJson: nächste Leerung als kompaktes JSON
- json: vollständiger Jahresplan als JSON

Eine Postleitzahl kann zu mehreren Gemeinden gehören. Wenn streetRequired true ist, muss zusätzlich ein Straßen- oder Ortsteileintrag gewählt werden. Nicht eindeutige Postleitzahl-Endpunkte antworten mit HTTP 409 und error "selection_required". Verwende die im Verzeichnis angegebenen URLs, statt Pfade zu erraten.

Es gibt ein zentrales ${base}/llms.txt für den gesamten Dienst. Separate llms.txt-Dateien pro Ort sind nicht erforderlich; die ortsspezifischen Daten stehen in nextJson und json.

## JSON-Antworten

Alle JSON-Antworten verwenden schemaVersion 1. nextJson enthält asOf, location, next und meta. next ist null, wenn kein zukünftiger Termin vorliegt; andernfalls enthält es date und alle collections dieses Tages. json enthält location, collections und meta und akzeptiert optional die Filter from=YYYY-MM-DD, to=YYYY-MM-DD und type=residual|organic|paper|yellow.

Datumswerte sind lokale YYYY-MM-DD-Kalendertage. Prüfe vor der Verwendung meta.stale. Quelle und Zeitpunkt der letzten erfolgreichen Prüfung stehen in meta.sourceUrl und meta.fetchedAt.
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" },
  });
}
