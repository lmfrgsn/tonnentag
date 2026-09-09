# Tonnentag

Tonnentag ist ein bewusst kleiner, inoffizieller Abfuhrkalender. Die Anwendung beantwortet zuerst die Frage „Welche Tonne kommt als Nächstes?“ und stellt dieselben Termine für Agents auch als JSON bereit.

Aktuell unterstützt Tonnentag den vollständigen **Rhein-Lahn-Kreis**:

- 137 Gemeinden und Städte
- 24 Postleitzahlen
- 681 konkrete Abfuhrgebiete
- Straßenwahl für Bad Ems, Diez und Lahnstein sowie Ortsteilwahl für Diethardt
- normale Haushaltsbehälter bis 240 Liter

Eine deutschlandweite Abdeckung, Konten und eigene Benachrichtigungen gehören noch nicht zu diesem MVP. Stattdessen erzeugt jede Terminseite einen ortsspezifischen Prompt, mit dem sich eine tägliche Prüfung in ChatGPT oder Claude einrichten lässt.

## Architektur

Die Anwendung verwendet Next.js 16 mit App Router, React Server Components und Tailwind CSS 4. Die Fachlogik ist vom Quellformat und von der Darstellung getrennt:

- `lib/domain.ts` – quellenunabhängige Datentypen
- `data/rhein-lahn-locations.json` – offizielles Orts-, PLZ- und Straßenregister
- `data/rhein-lahn-schedules.json` – deduplizierter Jahres-Snapshot aller Abfuhrgebiete
- `lib/district.ts` – Auflösung von PLZ, Ort, Straße und kanonischer URL
- `lib/adapters/rhein-lahn.ts` – Abruf und tolerantes Parsen der Rhein-Lahn-ICS-Datei
- `lib/normalize.ts` – Alias-Mapping, IDs, Deduplizierung und Sortierung
- `lib/validation.ts` – Plausibilitäts- und Sicherheitsprüfungen
- `lib/schedule.ts` – Gruppierung und Auswahl der nächsten Leerung
- `scripts/discover-rhein-lahn.ts` – liest die offiziellen Orts- und Straßenkennungen
- `scripts/refresh-rhein-lahn-district.ts` – aktualisiert den vollständigen Snapshot
- `.github/workflows/refresh-schedules.yml` – prüft den Snapshot wöchentlich und stößt bei Erfolg ein neues Deployment an

Seitenzugriffe lesen nie live von der Behördenseite. Der eingecheckte Snapshot ist immer verfügbar. Die 681 Gebiete werden über gemeinsame Terminvorlagen gespeichert, damit identische Straßenkalender nicht hunderte Male eingecheckt werden. Ein erfolgreicher Refresh ersetzt den Snapshot atomar; bei einzelnen Quellenfehlern bleibt für das betroffene Gebiet der letzte gültige Stand erhalten. Größere oder unvollständige Fehlerläufe veröffentlichen keine Datei.

## Offizielle Quelle

Die sichtbare Rhein-Lahn-Seite verlinkt direkt auf folgenden strukturierten Kalender-Endpunkt:

```text
https://www.rhein-lahn-kreis-abfallwirtschaft.de/abfuhr_export.php?cs=6615&file=ics&gemeinde=129&strasse=&jahr=YYYY
```

Jede Gemeinde besitzt eine offizielle `gemeinde`-Kennung. Bad Ems, Diez und Lahnstein benötigen zusätzlich eine `strasse`-Kennung; Diethardt unterscheidet zwei Ortsteile. Die Upstream-Datei enthält verwertbare `DTSTART`, `SUMMARY` und `LOCATION`-Felder, lässt aber unter anderem `PRODID`, `UID` und `DTSTAMP` aus. Tonnentag parst sie daher tolerant und überführt die Termine in das eigene normalisierte Datenmodell.

## Routen

| Route | Zweck |
| --- | --- |
| `/` | PLZ-Suche |
| `/{plz}` | Abfuhrübersicht oder Ortsauswahl |
| `/{plz}/{ort}` | Abfuhrübersicht oder Straßenwahl |
| `/{plz}/{ort}/{strasse}` | Straßenbezogene Abfuhrübersicht |
| `/65629/next.json` | Nächste Leerung als kompaktes JSON |
| `/65629.json` | Normalisierter Kalender als JSON |
| `/rhein-lahn-kreis.json` | Verzeichnis aller Orte, Straßen und Daten-URLs |
| `/llms.txt` | Kurzdokumentation für Agents |
| `/robots.txt` | Crawler-Regeln |
| `/sitemap.xml` | Öffentliche Seiten |

Nicht unterstützte Postleitzahlen erhalten einen hilfreichen 404-Zustand. Gemeinsam genutzte Postleitzahlen führen zuerst zu einer Ortsauswahl; in den vier straßenabhängigen Kommunen folgt eine Straßen- oder Ortsteilauswahl. Die vollständigen JSON-Dateiendungsrouten werden in `next.config.ts` intern auf dynamische Route Handler umgeschrieben; ihre öffentlichen URLs bleiben unverändert.

### Nächste Leerung

`/65629/next.json` liefert den lokalen Stichtag in `asOf`, reduzierte Ortsdaten, die nächste Leerung und die Frischemetadaten. Wenn mehrere Tonnen am selben Tag geleert werden, stehen sie gemeinsam in `next.collections`. Gibt es keinen zukünftigen Termin, ist `next` gleich `null`.

Die menschliche Terminseite verwendet genau diesen Endpunkt für einen kopierbaren Erinnerungs-Prompt. Er weist den gewählten KI-Assistenten an, die URL täglich neu abzurufen, `asOf` als lokalen Stichtag zu verwenden und nur dann an alle Tonnen zu erinnern, wenn `next.date` am folgenden Kalendertag liegt. Veraltete Daten aus `meta.stale` werden ausdrücklich als solche gemeldet.

Beispiel (gekürzt):

```json
{
  "schemaVersion": 1,
  "asOf": "2026-08-25",
  "location": {
    "name": "Niederneisen",
    "postalCode": "65629",
    "timezone": "Europe/Berlin"
  },
  "next": {
    "date": "2026-08-31",
    "collections": [
      {
        "type": "organic",
        "label": "Bioabfall"
      }
    ]
  },
  "meta": {
    "fetchedAt": "2026-08-25T08:44:07.140Z",
    "stale": false
  }
}
```

### JSON-Filter

`/65629.json` akzeptiert optional:

- `from=YYYY-MM-DD`
- `to=YYYY-MM-DD`
- `type=residual|organic|paper|yellow`

Unbekannte oder ungültige Filter liefern eine JSON-Antwort mit Status `400`. Öffentliche JSON-Antworten erlauben lesenden CORS-Zugriff.

Beispiel (gekürzt):

```json
{
  "schemaVersion": 1,
  "location": {
    "id": "de-rp-rhein-lahn-niederneisen",
    "name": "Niederneisen",
    "postalCode": "65629",
    "state": "Rheinland-Pfalz",
    "district": "Rhein-Lahn-Kreis",
    "countryCode": "DE",
    "timezone": "Europe/Berlin",
    "source": {
      "provider": "Rhein-Lahn-Kreis Abfallwirtschaft",
      "locationId": "129",
      "url": "https://www.rhein-lahn-kreis-abfallwirtschaft.de/..."
    }
  },
  "collections": [
    {
      "id": "de-rp-rhein-lahn-niederneisen-2026-08-31-organic",
      "date": "2026-08-31",
      "type": "organic",
      "label": "Bioabfall",
      "sourceLabel": "Bioabfall"
    }
  ],
  "meta": {
    "fetchedAt": "2026-08-25T08:44:07.140Z",
    "sourceUrl": "https://www.rhein-lahn-kreis-abfallwirtschaft.de/abfuhr_export.php?...",
    "stale": false
  }
}
```

Datumseinträge sind lokale Kalendertage und werden nicht über UTC verschoben. `meta.stale` wird beim Ausliefern berechnet und nach acht Tagen ohne erfolgreiche Aktualisierung auf `true` gesetzt.

## Lokale Entwicklung

Voraussetzung ist Node.js 22 oder neuer (das Test- und Refresh-Skript nutzt das native TypeScript-Stripping von Node 22).

```bash
npm install
npm run dev
```

Prüfungen:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Den lokalen Snapshot aus der offiziellen Quelle aktualisieren:

```bash
npm run refresh
```

Normale Tests lesen die sanitizierte Fixture unter `tests/fixtures/` und benötigen keinen Netzwerkzugriff.

## Umgebungsvariablen

| Variable | Erforderlich | Zweck |
| --- | --- | --- |
| `SITE_URL` | Produktion | Basis-URL für Canonicals, Sitemap und `llms.txt` |
| `NEXT_PUBLIC_SITE_URL` | Alternative | Öffentliche Basis-URL, falls `SITE_URL` nicht gesetzt ist |

Ohne Site-URL wird lokal `http://localhost:3000` und in Produktion `https://www.tonnentag.com` verwendet.

## Analytics

Tonnentag verwendet Vercel Web Analytics für private, aggregierte Seitenstatistiken. Es sind keine Analytics-Umgebungsvariablen nötig. Nach dem Deployment muss Web Analytics einmalig im Vercel-Projekt unter **Analytics** aktiviert werden. Es werden nur die automatischen Seitenaufrufe erfasst; eigene Events oder eine öffentliche Statistikseite sind nicht eingerichtet.

## Automatische Aktualisierung

Der GitHub-Workflow `.github/workflows/refresh-schedules.yml` läuft montags um:

```text
17 3 * * 1
```

GitHub verwendet UTC. Der Workflow lässt sich zusätzlich manuell über **Actions → Refresh schedules → Run workflow** starten. Er benötigt keine eigenen Secrets; die explizite `contents: write`-Berechtigung gilt nur für den aktualisierten Snapshot.

Ein Refresh:

1. lädt alle 681 Kalender des aktuellen Jahres mit 12-Sekunden-Timeout,
2. lehnt HTML-Fehlerseiten und unvollständige ICS-Antworten ab,
3. prüft den zurückgegebenen Ort,
4. normalisiert, dedupliziert und sortiert alle Termine,
5. vergleicht jeden Kalender mit seinem letzten gültigen Stand,
6. behält bei wenigen Einzelstörungen den vorherigen Stand des betroffenen Gebiets,
7. veröffentlicht nur einen vollständigen, atomar geschriebenen Snapshot,
8. führt TypeScript-, Test- und Build-Prüfungen aus und committet die Datei nur bei Erfolg.

Bei aktivierter Vercel-Git-Integration erzeugt der Workflow-Commit automatisch ein neues Deployment. Der Workflow wird erst aktiv, nachdem das Repository zu GitHub gepusht wurde; die lokale Datei allein plant noch keinen Lauf.

## Rhein-Lahn-Register aktualisieren

1. Mit `scripts/discover-rhein-lahn.ts` die offiziellen Orts- und Straßenkennungen abrufen.
2. Das amtliche Gemeindeverzeichnis als Text unter `tmp/pdfs/` bereitstellen.
3. Mit `scripts/build-rhein-lahn-registry.ts` das Orts- und PLZ-Register erzeugen.
4. Mit `npm run refresh` den deduplizierten Jahres-Snapshot aktualisieren.
5. Registry-, Parser- und Normalisierungstests ausführen.

Das Register bildet mehrere Gemeinden pro Postleitzahl sowie mehrere Straßenkalender pro Gemeinde ausdrücklich ab. Die Oberfläche fragt nur dann nach Ort oder Straße, wenn die Postleitzahl allein nicht eindeutig ist.

## Neue Behörde anbinden

Eine Quellenklasse implementiert:

```ts
interface WasteScheduleSource {
  fetch(location: Location, now?: Date): Promise<SourceSchedule>
  normalize(source: SourceSchedule, location: Location): NormalizedSchedule
}
```

Quellspezifisches HTTP- und Parsing-Verhalten bleibt im Adapter. Der Rest der App verarbeitet ausschließlich `NormalizedSchedule`. Neue Upstream-Bezeichnungen müssen explizit auf `residual`, `organic`, `paper`, `yellow` oder `unknown` abgebildet werden. Unbekannte Einträge bleiben mit ihrem `sourceLabel` erhalten.

## Bekannte Einschränkungen

- Der Rhein-Lahn-Adapter lädt den Kalender des aktuellen Jahres. Ein neuer Jahresplan erscheint nach dem ersten erfolgreichen Refresh im neuen Jahr.
- Die offizielle Datei enthält auch einzelne weitere Sammlungen wie Problemabfall. Sie werden regelkonform als `unknown` erhalten, nicht still verworfen.
- Der Upstream bietet keine verlässliche Änderungszeit; `fetchedAt` bezeichnet die letzte erfolgreiche Prüfung.
- Termine für 1.100-Liter-Restabfallbehälter sind im verwendeten Kalender nicht enthalten.
