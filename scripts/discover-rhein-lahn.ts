import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const PAGE =
  "https://www.rhein-lahn-kreis-abfallwirtschaft.de/html/Privathaushalte/Abfuhrtermine/index/cs_6615.html";

type Option = { id: string; name: string };
type SourceLocation = Option & { streets: Option[] };

function decodeHtml(value: string): string {
  const named: Record<string, string> = {
    amp: "&",
    apos: "'",
    auml: "ä",
    Auml: "Ä",
    eacute: "é",
    gt: ">",
    lt: "<",
    nbsp: " ",
    Ouml: "Ö",
    ouml: "ö",
    quot: '"',
    szlig: "ß",
    Uuml: "Ü",
    uuml: "ü",
  };

  return value
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) =>
      String.fromCodePoint(Number.parseInt(code, 16)),
    )
    .replace(/&([a-z]+);/gi, (entity, name: string) => named[name] ?? entity)
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function selectOptions(html: string, name: string): Option[] {
  const select = html.match(
    new RegExp(`<select[^>]+name=["']${name}["'][^>]*>([\\s\\S]*?)<\\/select>`, "i"),
  )?.[1];
  if (!select) return [];

  return [...select.matchAll(/<option[^>]+value=["']([^"']*)["'][^>]*>([\s\S]*?)<\/option>/gi)]
    .map((match) => ({ id: match[1].trim(), name: decodeHtml(match[2]) }))
    .filter((option) => option.id && option.name);
}

async function fetchPage(locationId: string): Promise<string> {
  const url = new URL(PAGE);
  url.searchParams.set("gemeinde", locationId);
  const response = await fetch(url, {
    headers: { Accept: "text/html" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`${locationId}: HTTP ${response.status}`);
  return response.text();
}

async function mapWithConcurrency<T, R>(
  values: readonly T[],
  limit: number,
  worker: (value: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(values.length);
  let cursor = 0;

  async function run() {
    while (cursor < values.length) {
      const index = cursor++;
      results[index] = await worker(values[index]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, run));
  return results;
}

const indexHtml = await fetchPage("1");
const municipalities = selectOptions(indexHtml, "gemeinde");
const locations = await mapWithConcurrency(municipalities, 6, async (municipality) => {
  const html = municipality.id === "1" ? indexHtml : await fetchPage(municipality.id);
  return { ...municipality, streets: selectOptions(html, "strasse") } satisfies SourceLocation;
});

const outputPath = resolve("tmp", "rhein-lahn-source-locations.json");
await mkdir(resolve("tmp"), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(locations, null, 2)}\n`, "utf8");

const streetLocations = locations.filter((location) => location.streets.length > 0);
console.log(
  JSON.stringify(
    {
      outputPath,
      municipalities: locations.length,
      streetSpecificMunicipalities: streetLocations.length,
      streets: streetLocations.reduce((sum, location) => sum + location.streets.length, 0),
      streetLocations: streetLocations.map((location) => ({
        id: location.id,
        name: location.name,
        streets: location.streets.length,
      })),
    },
    null,
    2,
  ),
);
