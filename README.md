# Tonnentag

**Which bin goes out next?** Tonnentag is a small, unofficial bin collection calendar for the Rhein-Lahn-Kreis in Germany. Enter a postcode and it answers that one question first, then shows the upcoming collection dates. The same dates are available as clean JSON, so an AI assistant, a script or an e-ink display can use them too.

Live at **[tonnentag.com](https://www.tonnentag.com)**. The interface is in German, because the people using it live there.

<p align="center"><img src="docs/tonnentag-next-collection.webp" width="560" alt="Tonnentag for Dachsenhausen: the organic bin goes out tomorrow, and a neighbour's bin rolls in beside it. The following collections are listed below."></p>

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
| `lib/adapters/rlk-abfall.ts` | Reads the district's collection data from rlk-abfall.de |
| `lib/normalize.ts` | Maps bin names, builds IDs, deduplicates and sorts |
| `lib/validation.ts` | Plausibility and safety checks on incoming data |
| `lib/schedule.ts` | Groups collections and picks the next one |
| `scripts/refresh-rhein-lahn-district.ts` | Rebuilds the full snapshot |
| `.github/workflows/refresh-schedules.yml` | Checks the snapshot weekly and triggers a new deploy when it changes |

Many streets share an identical calendar, so the 681 areas are stored as references to shared schedule templates rather than 681 copies.

### The official source

Collection dates come from the Rhein-Lahn waste authority's lookup at [rlk-abfall.de/abfuhrtermine](https://rlk-abfall.de/abfuhrtermine/). The page loads a single script, `daten.<hash>.js`, that holds every place's dates (in December 2026: all of 2027, plus 2026 kept as an archived year), plus a street table for the towns that are split into zones. The site also offers a calendar file per place at `rlk-abfall.de/kalender/<place>.ics`, built from the same data; Tonnentag reads the script because one request covers every area, including the street-level ones.

The adapter finds that script on the page, extracts the `window.__RLK_DATA__` object and resolves each area in the register the same way the site's own lookup does:

- municipalities match by the site's slug of their name; the two spelled differently (`Sankt Goarshausen`, `Holzhausen an der Haide`) have explicit aliases
- streets in Bad Ems, Diez and Lahnstein map to a zone such as `Bad Ems 2`; 27 outlying Lahnstein streets are served with a neighbouring place's calendar (Becheln, Braubach, Friedrichssegen and others)
- Diethardt's two districts are separate places

Anything it can't resolve to exactly one place, a missing bin or a malformed date stops the refresh instead of being guessed. The data isn't a published API, though: if the site changes its structure, the refresh fails loudly and the last good snapshot stays live.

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

The website and the API are the same service, not two versions of it: every page a person can open has a JSON twin built from the same snapshot. [`/llms.txt`](https://www.tonnentag.com/llms.txt) tells an agent how to resolve a place through the directory, which endpoint to use, and how to read the answer. Every response says where the dates came from and whether they may be out of date (`meta.sourceUrl`, `meta.fetchedAt`, `meta.stale`), so an agent can pass that on instead of guessing.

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

Tests read a trimmed copy of the source script and the live street table in `tests/fixtures/` and need no network access.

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

1. downloads the district's data from rlk-abfall.de, with a 20-second timeout
2. rejects a missing, empty or malformed data script
3. maps every area in the register to exactly one place, and checks that all four bins have valid dates
4. normalises, deduplicates and sorts every collection
5. refuses a calendar with no dates ahead, or where any of the four bins shrinks by more than 40% in the current or a later year, against the last valid version (past years may drop out)
6. keeps the previous version for an area if only a few areas fail (at most 2%, so 13 of 681)
7. publishes only a complete snapshot, written atomically
8. runs the TypeScript, test and build checks, and commits the file only if they pass

With Vercel's Git integration, that commit triggers a new deploy.

## Updating the Rhein-Lahn register

`data/rhein-lahn-locations.json` lists every municipality, postcode and, for Bad Ems, Diez, Lahnstein and Diethardt, every street. It changes rarely and is edited by hand.

1. Add or rename the place or street in `data/rhein-lahn-locations.json`.
2. Run `npm run refresh`. It fails if a place or street can't be found in the rlk-abfall.de data, naming the missing one.
3. Run `npm test`.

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

- The source has so far published the coming year in the autumn. If it hasn't by the end of December, Tonnentag runs out of dates and says so; it doesn't invent them.
- Only the four bins are included. The mobile hazardous-waste collection (Schadstoffmobil) is listed separately on the site and isn't shown.
- The source is a script on a website, not an API, so a redesign can break the refresh until the adapter is updated.
- `fetchedAt` means the last successful check, not when the authority last changed its dates.
- Collections for 1,100-litre general waste containers aren't included in the calendar Tonnentag uses.

---

Tonnentag is an independent project and is not affiliated with the Rhein-Lahn-Kreis or its waste authority.
