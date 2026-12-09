import { parse, type Node } from "acorn";
import type {
  Location,
  NormalizedSchedule,
  SourceEvent,
  SourceSchedule,
  WasteScheduleSource,
} from "../domain.ts";
import { normalizeSourceSchedule } from "../normalize.ts";

/**
 * Rhein-Lahn-Kreis Abfallwirtschaft moved to rlk-abfall.de in autumn 2026 and the old export
 * (abfuhr_export.php) went with it. The new lookup ships the whole district's data as
 * `window.__RLK_DATA__` in a hashed `daten.<hash>.js` bundle; the site also serves a calendar per
 * place at `/kalender/<slug>.ics`, built from the same data. This adapter reads the bundle (one
 * request for all 681 areas), resolves places and streets exactly the way the site's own app
 * does, and fails loudly on anything it can't resolve unambiguously.
 */
export const RLK_PAGE_URL = "https://rlk-abfall.de/abfuhrtermine/";

const DATA_SCRIPT = /<script[^>]+src=["']([^"']*\/daten\.[a-z0-9]+\.js[^"']*)["']/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Source bin keys and the German labels Tonnentag's normaliser already understands. */
const BIN_LABELS = {
  rm: "Restabfall",
  bio: "Bioabfall",
  ppk: "Altpapier",
  dsd: "Gelbe Tonne",
} as const;
type BinKey = keyof typeof BIN_LABELS;

type RlkDates = { wd?: string; dates: string[]; shifted?: string[] };
/** A bin: the newest year in `dates`, earlier years under keys like `d26`. */
type RlkBin = RlkDates & Record<string, unknown>;
export type RlkPlace = { vg?: string } & Partial<Record<BinKey, RlkBin>>;
export type RlkData = {
  orte: Record<string, RlkPlace>;
  /** Street-level towns: [street, zone]. A zone is a number (`Bad Ems 2`), another place's slug
   * (`becheln`) or `town-slug:number` (`bad-ems:2`). */
  streets: Record<string, Array<[string, number | string]>>;
  meta?: { stand?: string };
};

/** Register names the site spells differently. Everything else must match exactly (by slug). */
const PLACE_ALIASES: Record<string, string> = {
  "Sankt Goarshausen": "St. Goarshausen",
  "Holzhausen an der Haide": "Holzhausen",
};

/** Register areas that have no regular bin collection at all, as `municipality|street`. */
const NO_COLLECTION_AREAS = new Set(["Diez|ohne festen Wohnsitz"]);

export function findDataScriptUrl(html: string, pageUrl = RLK_PAGE_URL): string {
  const match = DATA_SCRIPT.exec(html);
  if (!match) throw new Error("Die Abfuhrtermine-Seite verweist auf kein Daten-Skript (daten.*.js).");
  return new URL(match[1], pageUrl).toString();
}

type AnyNode = Node & Record<string, unknown>;

/** Every node in an acorn tree, depth first. */
function* nodesOf(node: unknown): Generator<AnyNode> {
  if (Array.isArray(node)) {
    for (const child of node) yield* nodesOf(child);
  } else if (node && typeof node === "object" && typeof (node as AnyNode).type === "string") {
    yield node as AnyNode;
    for (const [key, value] of Object.entries(node)) {
      if (key !== "type" && key !== "start" && key !== "end") yield* nodesOf(value);
    }
  }
}

const DATA_NAME = "__RLK_DATA__";

/**
 * Reads the object the bundle assigns to `window.__RLK_DATA__`. The script is parsed as
 * JavaScript, not pattern-matched: comments and strings can't pose as data, and the bundle must
 * name `__RLK_DATA__` exactly once, in a top-level `window.__RLK_DATA__ = { … }` statement. A
 * second assignment, a later patch or a conditional one means the format changed, so it stops.
 */
export function parseRlkDataScript(script: string): RlkData {
  let program: AnyNode;
  try {
    program = parse(script, { ecmaVersion: "latest", sourceType: "script" }) as unknown as AnyNode;
  } catch (error) {
    throw new Error(`Das Daten-Skript ist kein gültiges JavaScript: ${(error as Error).message}`);
  }

  const mentions = [...nodesOf(program)].filter(
    (node) =>
      (node.type === "Identifier" && node.name === DATA_NAME) ||
      (node.type === "Literal" && node.value === DATA_NAME),
  ).length;
  if (mentions !== 1) {
    throw new Error(`Das Daten-Skript nennt ${DATA_NAME} ${mentions}-mal, erwartet einmal.`);
  }

  const assignment = (program.body as AnyNode[])
    .map((statement) => (statement.type === "ExpressionStatement" ? (statement.expression as AnyNode) : undefined))
    .find((expression) => {
      if (expression?.type !== "AssignmentExpression" || expression.operator !== "=") return false;
      const target = expression.left as AnyNode;
      return (
        target.type === "MemberExpression" &&
        !target.computed &&
        (target.object as AnyNode).type === "Identifier" &&
        (target.object as AnyNode).name === "window" &&
        (target.property as AnyNode).name === DATA_NAME
      );
    });
  const value = assignment?.right as AnyNode | undefined;
  if (!value || value.type !== "ObjectExpression") {
    throw new Error(`${DATA_NAME} wird nicht als Objekt zugewiesen.`);
  }

  // JSON.parse on the object's own source: data only, no expressions.
  const data = JSON.parse(script.slice(value.start, value.end)) as RlkData;
  if (!data || typeof data.orte !== "object" || Object.keys(data.orte).length === 0) {
    throw new Error(`${DATA_NAME} enthält keine Orte.`);
  }
  if (!data.streets || typeof data.streets !== "object") {
    throw new Error(`${DATA_NAME} enthält kein Straßenverzeichnis.`);
  }
  return data;
}

/** The site's own slug function (app.js): lowercase, umlauts spelled out, other runs to "-". */
export function rlkSlug(name: string): string {
  return String(name)
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/ /g, "-");
}

type Index = {
  /** Places without zones, by slug. */
  places: Map<string, RlkPlace>;
  /** Zoned towns (`Bad Ems 1`, `Bad Ems 2` …), by town slug, then zone number. */
  zones: Map<string, Map<string, RlkPlace>>;
};
const indexes = new WeakMap<RlkData, Index>();

/** Groups places the way the site does, refusing any slug that two names would share. */
function indexOf(data: RlkData): Index {
  const cached = indexes.get(data);
  if (cached) return cached;
  const zonedTowns = new Set(Object.keys(data.streets).map(rlkSlug));
  const index: Index = { places: new Map(), zones: new Map() };
  const seen = new Map<string, string>();
  for (const [name, place] of Object.entries(data.orte)) {
    const slug = rlkSlug(name);
    if (seen.has(slug)) throw new Error(`Mehrdeutiger Ort in den neuen Daten: ${seen.get(slug)} / ${name}.`);
    seen.set(slug, name);
    const zone = /^(.*) (\d+)$/.exec(name);
    if (zone && zonedTowns.has(rlkSlug(zone[1]))) {
      const town = rlkSlug(zone[1]);
      if (!index.zones.has(town)) index.zones.set(town, new Map());
      index.zones.get(town)!.set(zone[2], place);
    } else {
      index.places.set(slug, place);
    }
  }
  indexes.set(data, index);
  return index;
}

function placeNamed(data: RlkData, name: string): RlkPlace | undefined {
  return indexOf(data).places.get(rlkSlug(PLACE_ALIASES[name] ?? name));
}

/** Follows a street table zone the same way the site's app does. */
function zonePlace(data: RlkData, town: string, zone: number | string): RlkPlace {
  const { places, zones } = indexOf(data);
  if (typeof zone === "number") {
    const place = zones.get(rlkSlug(town))?.get(String(zone));
    if (!place) throw new Error(`Bezirk ${zone} fehlt für ${town}.`);
    return place;
  }
  const parts = zone.split(":");
  if (parts.length > 2 || !parts[0]) throw new Error(`Ungültiger Bezirksverweis: ${zone}.`);
  const [target, district] = parts;
  const place = district === undefined ? places.get(target) : zones.get(target)?.get(district);
  if (!place) throw new Error(`Unbekanntes Abfuhrgebiet: ${zone}.`);
  return place;
}

/**
 * Resolves a register location to its place in the new data. Returns `null` for areas with no
 * regular collection, and throws when a place or street can't be found or matches more than one
 * entry, so the refresh fails loudly rather than publishing a wrong calendar.
 */
export function resolveRlkPlace(data: RlkData, location: Location): RlkPlace | null {
  const street = location.street?.name;
  if (!street) {
    const place = placeNamed(data, location.name);
    if (!place) throw new Error(`Ort fehlt in den neuen Daten: ${location.name}.`);
    return place;
  }
  if (NO_COLLECTION_AREAS.has(`${location.name}|${street}`)) return null;

  const tableKeys = Object.keys(data.streets).filter((town) => rlkSlug(town) === rlkSlug(location.name));
  if (tableKeys.length > 1) throw new Error(`Straßenverzeichnis mehrfach in den neuen Daten: ${location.name}.`);
  const tableKey = tableKeys[0];
  if (tableKey) {
    const rows = data.streets[tableKey].filter(([candidate]) => rlkSlug(candidate) === rlkSlug(street));
    if (rows.length === 0) throw new Error(`Straße fehlt in den neuen Daten: ${location.name}, ${street}.`);
    if (rows.length > 1) throw new Error(`Straße mehrfach in den neuen Daten: ${location.name}, ${street}.`);
    return zonePlace(data, tableKey, rows[0][1]);
  }

  // Districts kept as streets in the register (Diethardt: "OT Diethardt", "OT Münchenroth")
  // are places of their own in the new data.
  const place = placeNamed(data, street.replace(/^OT /, ""));
  if (!place) throw new Error(`Ortsteil fehlt in den neuen Daten: ${location.name}, ${street}.`);
  return place;
}

function dateList(value: unknown, where: string): string[] {
  const dates = (value as RlkDates | undefined)?.dates;
  if (!Array.isArray(dates) || dates.length === 0 || !dates.every((date) => typeof date === "string" && DATE.test(date))) {
    throw new Error(`Ungültige oder fehlende Termine: ${where}.`);
  }
  return dates;
}

/** Every date for a bin: the current `dates` plus each earlier year kept under a `dNN` key. */
function binDates(bin: RlkBin, where: string): string[] {
  const archived = Object.entries(bin).filter(([key]) => /^d\d{2}$/.test(key));
  return [
    ...dateList(bin, where),
    ...archived.flatMap(([key, value]) => dateList(value, `${where}.${key}`)),
  ];
}

export function rlkPlaceToSourceSchedule(
  place: RlkPlace | null,
  sourceUrl: string,
  fetchedAt: string,
): SourceSchedule {
  const events: SourceEvent[] = [];
  if (place) {
    // Every place on the site has all four bins; a missing one means the data changed shape.
    for (const [key, label] of Object.entries(BIN_LABELS) as Array<[BinKey, string]>) {
      const bin = place[key];
      if (!bin) throw new Error(`${label} fehlt in den neuen Daten.`);
      for (const date of binDates(bin, key)) events.push({ date, sourceLabel: label });
    }
  }
  return { events, fetchedAt, sourceUrl, warnings: [] };
}

async function fetchText(url: string, accept: string): Promise<string> {
  const response = await fetch(url, {
    headers: { Accept: accept, "User-Agent": "Tonnentag (+https://www.tonnentag.com)" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`${url} antwortete mit HTTP ${response.status}.`);
  return response.text();
}

export async function fetchRlkData(): Promise<{ data: RlkData; sourceUrl: string }> {
  const html = await fetchText(RLK_PAGE_URL, "text/html");
  const sourceUrl = findDataScriptUrl(html);
  const script = await fetchText(sourceUrl, "application/javascript, text/javascript, */*;q=0.5");
  return { data: parseRlkDataScript(script), sourceUrl };
}

export class RlkAbfallSource implements WasteScheduleSource {
  private loaded?: Promise<{ data: RlkData; sourceUrl: string }>;

  /** Pass already-loaded data in tests; otherwise the district data is fetched once and reused. */
  constructor(preloaded?: { data: RlkData; sourceUrl: string }) {
    if (preloaded) this.loaded = Promise.resolve(preloaded);
  }

  async fetch(location: Location, now: Date = new Date()): Promise<SourceSchedule> {
    this.loaded ??= fetchRlkData();
    const { data, sourceUrl } = await this.loaded;
    return rlkPlaceToSourceSchedule(resolveRlkPlace(data, location), sourceUrl, now.toISOString());
  }

  normalize(source: SourceSchedule, location: Location): NormalizedSchedule {
    return normalizeSourceSchedule(source, location);
  }

  /** True for register areas that deliberately have no collections (see NO_COLLECTION_AREAS). */
  static hasNoCollections(location: Location): boolean {
    return !!location.street && NO_COLLECTION_AREAS.has(`${location.name}|${location.street.name}`);
  }
}
