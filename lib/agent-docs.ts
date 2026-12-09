import {
  DISTRICT_REGISTRY,
  getAllAreaPaths,
  getAllPostcodes,
} from "./district.ts";

export function createLlmsText(baseUrl: string): string {
  const base = baseUrl.replace(/\/$/, "");
  const municipalities = DISTRICT_REGISTRY.municipalities;
  const selectionNames = municipalities
    .filter((municipality) => municipality.streets.length > 0)
    .map((municipality) => municipality.name)
    .join(", ");

  return `# Tonnentag

Tonnentag ist ein inoffizieller Dienst für Abfuhrtermine im Rhein-Lahn-Kreis. Die Daten stammen von der Rhein-Lahn-Kreis Abfallwirtschaft. Tonnentag ist nicht mit der Rhein-Lahn-Kreis Abfallwirtschaft verbunden. Eine bundesweite Abdeckung wird nicht angeboten.

## Wann Tonnentag verwenden

Verwende Tonnentag, wenn eine Person nach der nächsten Leerung oder nach Abfuhrterminen für Restabfall, Bioabfall, Altpapier oder die Gelbe Tonne an einem unterstützten Ort im Rhein-Lahn-Kreis fragt. Löse den Ort zuerst über das Gebietsverzeichnis auf und verwende anschließend nextJson für die nächste Leerung oder json für den vollständigen Kalender (laufendes und nächstes Jahr). Verwende die Daten nicht für 1.100-Liter-Restabfallbehälter; deren Termine sind nicht enthalten.

## Wichtige Links

- [Tonnentag Startseite](${base}/)
- [Gebiets- und URL-Verzeichnis](${base}/rhein-lahn-kreis.json)
- [Beispiel: nächste Leerung für Niederneisen](${base}/65629/next.json)
- [Beispiel: vollständiger Kalender für Niederneisen](${base}/65629.json)
- [Offizielle Rhein-Lahn-Kreis Abfallwirtschaft](https://rlk-abfall.de/abfuhrtermine/)

## Abdeckung

Unterstützt werden ${municipalities.length} Gemeinden und Städte, ${getAllPostcodes().length} Postleitzahlen und ${getAllAreaPaths().length} konkrete Abfuhrgebiete im Rhein-Lahn-Kreis. ${selectionNames} benötigen zusätzlich eine Straßen- oder Ortsteilauswahl.

## Orts- und URL-Verzeichnis

Das [Gebiets- und URL-Verzeichnis](${base}/rhein-lahn-kreis.json) ist der Einstiegspunkt für Agents. Jeder konkrete Eintrag enthält:
- path: menschliche Ansicht
- nextJson: nächste Leerung als kompaktes JSON
- json: vollständiger Kalender als JSON

Eine Postleitzahl kann zu mehreren Gemeinden gehören. Wenn streetRequired true ist, muss zusätzlich ein Straßen- oder Ortsteileintrag gewählt werden. Nicht eindeutige Postleitzahl-Endpunkte antworten mit HTTP 409 und error "selection_required". Verwende die im Verzeichnis angegebenen URLs, statt Pfade zu erraten.

Es gibt ein zentrales [llms.txt](${base}/llms.txt) für den gesamten Dienst. Separate llms.txt-Dateien pro Ort sind nicht erforderlich; die ortsspezifischen Daten stehen in nextJson und json.

## JSON-Antworten

Alle JSON-Antworten verwenden schemaVersion 1. nextJson enthält asOf, location, next und meta. next ist null, wenn kein zukünftiger Termin vorliegt; andernfalls enthält es date und alle collections dieses Tages. json enthält location, collections und meta und akzeptiert optional die Filter from=YYYY-MM-DD, to=YYYY-MM-DD und type=residual|organic|paper|yellow.

Datumswerte sind lokale YYYY-MM-DD-Kalendertage. Prüfe vor der Verwendung meta.stale. Quelle und Zeitpunkt der letzten erfolgreichen Prüfung stehen in meta.sourceUrl und meta.fetchedAt.

## Wiederkehrende Erinnerungen

Für eine tägliche Erinnerung rufe den passenden nextJson-Endpunkt bei jedem Lauf neu ab. Verwende asOf als heutigen lokalen Kalendertag und erinnere nur, wenn next.date genau einen Kalendertag danach liegt. Nenne alle Einträge aus next.collections. Bei next gleich null ist keine Erinnerung nötig; bei meta.stale gleich true muss auf die veralteten Daten hingewiesen werden. Die menschliche Terminseite bietet dafür einen ortsspezifischen Prompt zum Kopieren an.
`;
}
