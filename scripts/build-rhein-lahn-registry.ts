import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

type SourceOption = { id: string; name: string };
type SourceMunicipality = SourceOption & { streets: SourceOption[] };

function municipalityName(value: string): string {
  return value.replace(
    /, große kreisangehörige Stadt$|, Loreleystadt, Stadt$|, Stadt$/,
    "",
  );
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/ß/g, "ss")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const sourcePath = resolve("tmp", "rhein-lahn-source-locations.json");
const directoryPath = resolve("tmp", "pdfs", "amtliches-gemeindeverzeichnis.txt");
const outputPath = resolve("data", "rhein-lahn-locations.json");

const sourceLocations = JSON.parse(
  await readFile(sourcePath, "utf8"),
) as SourceMunicipality[];
const directory = await readFile(directoryPath, "utf8");
const postcodeRows = [
  ...directory.matchAll(
    /^\s*(.*?)\s+Rhein-Lahn-Kreis\s+141 \d{2} \d{3}\s+(\d{5})\s*$/gm,
  ),
].map((match) => ({ name: municipalityName(match[1]), postalCode: match[2] }));
const postcodeByName = new Map(
  postcodeRows.map((row) => [row.name, row.postalCode]),
);

const missing = sourceLocations.filter(
  (location) => !postcodeByName.has(location.name),
);
if (missing.length > 0) {
  throw new Error(`Postleitzahlen fehlen für: ${missing.map(({ name }) => name).join(", ")}`);
}

const municipalities = sourceLocations.map((location) => ({
  id: location.id,
  name: location.name,
  slug: slugify(location.name),
  postalCode: postcodeByName.get(location.name)!,
  streets: location.streets.map((street) => ({
    id: street.id,
    name: street.name,
    slug: slugify(street.name),
  })),
}));

if (municipalities.length !== 137) {
  throw new Error(`137 Gemeinden erwartet, ${municipalities.length} gefunden.`);
}

for (const municipality of municipalities) {
  const slugs = municipality.streets.map((street) => street.slug);
  if (new Set(slugs).size !== slugs.length) {
    throw new Error(`Doppelte Straßen-Slugs in ${municipality.name}.`);
  }
}

await mkdir(resolve("data"), { recursive: true });
await writeFile(
  outputPath,
  `${JSON.stringify(
    {
      schemaVersion: 1,
      district: "Rhein-Lahn-Kreis",
      sourcePage:
        "https://www.rhein-lahn-kreis-abfallwirtschaft.de/html/Privathaushalte/Abfuhrtermine/index/cs_6615.html",
      municipalities,
    },
    null,
    2,
  )}\n`,
  "utf8",
);

console.log(
  JSON.stringify(
    {
      outputPath,
      municipalities: municipalities.length,
      postcodes: new Set(municipalities.map(({ postalCode }) => postalCode)).size,
      streets: municipalities.reduce((sum, municipality) => sum + municipality.streets.length, 0),
    },
    null,
    2,
  ),
);
