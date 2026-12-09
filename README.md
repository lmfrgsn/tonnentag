# Tonnentag

**Which bin goes out next?** Tonnentag is a small, unofficial bin collection calendar for the Rhein-Lahn-Kreis in Germany. Enter a postcode and it answers that one question first, then shows the upcoming collection dates. The same dates are available as clean JSON, so an AI assistant, a script or an e-ink display can use them too.

Live at **[tonnentag.com](https://www.tonnentag.com)**. The interface is in German, because the people using it live there.

## What it covers

The whole Rhein-Lahn-Kreis:

- 137 towns and municipalities
- 24 postcodes
- 681 collection areas
- street-level calendars for Bad Ems, Diez and Lahnstein, and the two districts of Diethardt
- standard household bins up to 240 litres

Germany-wide coverage, accounts and Tonnentag's own notifications are deliberately out of scope. Instead, every calendar page generates a ready-made prompt that sets up a daily reminder in ChatGPT or Claude (see [AI reminders](#ai-reminders)).

## How it works

Built with Next.js 16 (App Router, React Server Components) and Tailwind CSS 4.

Page views never call the council's website. The app serves a snapshot checked into the repository, which a GitHub Actions workflow refreshes every week from the official source. That keeps the site fast and available even when the source isn't.

The domain logic is separate from both the source format and the interface:

| File | Role |
| --- | --- |
| `lib/domain.ts` | Source-independent data types |
| `data/rhein-lahn-locations.json` | Official register of places, postcodes and streets |
| `data/rhein-lahn-schedules.json` | Deduplicated snapshot of the year's collections for every area |
| `lib/district.ts` | Resolves a postcode, place and street to a canonical URL |
| `lib/adapters/rhein-lahn.ts` | Fetches and leniently parses the Rhein-Lahn ICS calendar |
| `lib/normalize.ts` | Maps bin names, builds IDs, deduplicates and sorts |
| `lib/validation.ts` | Plausibility and safety checks on incoming data |
| `lib/schedule.ts` | Groups collections and picks the next one |
| `scripts/discover-rhein-lahn.ts` | Reads the official place and street IDs |
| `scripts/refresh-rhein-lahn-district.ts` | Rebuilds the full snapshot |
| `.github/workflows/refresh-schedules.yml` | Checks the snapshot weekly and triggers a new deploy when it changes |

Many streets share an identical calendar, so the 681 areas are stored as references to shared schedule templates rather than 681 copies.

### The official source

The Rhein-Lahn waste authority's website links to a structured calendar export:

```text
https://www.rhein-lahn-kreis-abfallwirtschaft.de/abfuhr_export.php?cs=6615&file=ics&gemeinde=129&strasse=&jahr=YYYY
```

Each municipality has an official `gemeinde` ID. Bad Ems, Diez and Lahnstein also need a `strasse` (street) ID, and Diethardt distinguishes two districts. The files have usable `DTSTART`, `SUMMARY` and `LOCATION` fields but leave out `PRODID`, `UID` and `DTSTAMP`, so Tonnentag parses them leniently and converts them into its own normalised model.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Postcode search |
| `/{postcode}` | Calendar, or a choice of places when the postcode is shared |
| `/{postcode}/{place}` | Calendar, or a choice of streets |
| `/{postcode}/{place}/{street}` | Street-level calendar |
| `/orte` | All supported places |
| `/{postcode}/…/next.json` | The next collection, as compact JSON |
| `/{postcode}/….json` | The full normalised calendar, as JSON |
| `/{postcode}/trmnl.json` | A compact feed for [TRMNL](https://usetrmnl.com) e-ink displays |
| `/rhein-lahn-kreis.json` | Directory of every place, street and data URL |
| `/llms.txt` | Short documentation for AI agents |
| `/robots.txt`, `/sitemap.xml` | Crawler rules and public pages |

Unsupported postcodes get a helpful 404. The `.json` URLs are rewritten to route handlers in `next.config.ts`, so the public URLs stay clean.

## JSON API

All JSON responses allow read-only CORS access.

### Next collection

`next.json` returns the local reference date in `asOf`, the place, the next collection day and freshness metadata. Bins collected on the same day are grouped in `next.collections`. When there's no future date, `next` is `null`.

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
    "collections": [{ "type": "organic", "label": "Bioabfall" }]
  },
  "meta": {
    "fetchedAt": "2026-08-25T08:44:07.140Z",
    "stale": false
  }
}
```

### Full calendar

The full calendar accepts optional filters:

- `from=YYYY-MM-DD`
- `to=YYYY-MM-DD`
- `type=residual|organic|paper|yellow` (general waste, organic, paper, and the yellow packaging bin)

Unknown or invalid filters return a JSON error with status `400`.

```json
{
  "schemaVersion": 1,
  "location": {
    "id": "de-rp-rhein-lahn-niederneisen",
    "name": "Niederneisen",
    "postalCode": "65629",
    "district": "Rhein-Lahn-Kreis",
    "timezone": "Europe/Berlin"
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
    "stale": false
  }
}
```

Dates are local calendar days and are never shifted through UTC. `meta.stale` is worked out when the response is served, and turns `true` after eight days without a successful refresh.

## AI reminders

Each calendar page offers a prompt you can copy, or open directly in ChatGPT or Claude. It asks the assistant to fetch that place's `next.json` every day, treat `asOf` as today, and remind you about every bin only when `next.date` is tomorrow. If the data is stale, the assistant is told to say so.

This gives people reminders without Tonnentag having to run accounts, email or push notifications.

## TRMNL display

[tonnentag-trmnl](https://github.com/lmfrgsn/tonnentag-trmnl) is a companion TRMNL plugin that shows the next two collections on an e-ink display, using the same data.

## Development

Requires Node.js 22 or newer: the tests and refresh script use Node's built-in TypeScript type stripping.

```bash
npm install
npm run dev
```

Checks:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Tests read a sanitised fixture in `tests/fixtures/` and need no network access.

To refresh the local snapshot from the official source:

```bash
npm run refresh
```

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `SITE_URL` | Production | Base URL for canonical links, the sitemap and `llms.txt` |
| `NEXT_PUBLIC_SITE_URL` | Alternative | Public base URL if `SITE_URL` isn't set |

Without either, the app uses `http://localhost:3000` locally and `https://www.tonnentag.com` in production.

### Analytics

Vercel Web Analytics provides private, aggregated page views. No environment variables are needed; enable Web Analytics once in the Vercel project. Only automatic page views are recorded.

## Automatic refresh

`.github/workflows/refresh-schedules.yml` runs every Monday at 03:17 UTC (`17 3 * * 1`), and can be started manually from **Actions → Refresh schedules → Run workflow**. It needs no secrets; its `contents: write` permission is only used to commit the updated snapshot.

A refresh:

1. downloads all 681 calendars for the current year, with a 12-second timeout each
2. rejects HTML error pages and incomplete ICS responses
3. checks that each response is for the place it asked for
4. normalises, deduplicates and sorts every collection
5. compares each calendar with its last valid version
6. keeps the previous version for an area if only a few requests fail
7. publishes only a complete snapshot, written atomically
8. runs the TypeScript, test and build checks, and commits the file only if they pass

With Vercel's Git integration, that commit triggers a new deploy.

## Updating the Rhein-Lahn register

1. Fetch the official place and street IDs with `scripts/discover-rhein-lahn.ts`.
2. Put the official municipality directory, as text, in `tmp/pdfs/`.
3. Build the place and postcode register with `scripts/build-rhein-lahn-registry.ts`.
4. Refresh the snapshot with `npm run refresh`.
5. Run the register, parser and normalisation tests.

The register models postcodes shared by several municipalities, and municipalities with several street calendars. The interface only asks for a place or street when the postcode alone isn't enough.

## Adding another authority

A source implements:

```ts
interface WasteScheduleSource {
  fetch(location: Location, now?: Date): Promise<SourceSchedule>
  normalize(source: SourceSchedule, location: Location): NormalizedSchedule
}
```

HTTP and parsing details stay inside the adapter; the rest of the app only handles `NormalizedSchedule`. New source labels must be mapped explicitly to `residual`, `organic`, `paper`, `yellow` or `unknown`. Unknown entries keep their `sourceLabel` instead of being dropped.

## Known limitations

- The adapter loads the current year's calendar. A new year's schedule appears after the first successful refresh in January.
- The official file also includes occasional other collections, such as hazardous waste. These are kept as `unknown`, not silently dropped.
- The source has no reliable last-modified time, so `fetchedAt` means the last successful check.
- Collections for 1,100-litre general waste containers aren't included in the calendar Tonnentag uses.

---

Tonnentag is an independent project and is not affiliated with the Rhein-Lahn-Kreis or its waste authority.
