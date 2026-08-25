import {
  DISTRICT_REGISTRY,
  getAreaPath,
  getMunicipalityPath,
} from "@/lib/district.ts";
import { publicJsonHeaders } from "@/lib/public-api.ts";

export function GET() {
  return Response.json(
    {
      schemaVersion: DISTRICT_REGISTRY.schemaVersion,
      district: DISTRICT_REGISTRY.district,
      sourcePage: DISTRICT_REGISTRY.sourcePage,
      municipalities: DISTRICT_REGISTRY.municipalities.map((municipality) => {
        const path = getMunicipalityPath(municipality);
        return {
          id: municipality.id,
          name: municipality.name,
          postalCode: municipality.postalCode,
          path,
          ...(municipality.streets.length === 0
            ? {
                json: `${path}.json`,
                nextJson: `${path}/next.json`,
              }
            : {
                streetRequired: true,
                streets: municipality.streets.map((street) => {
                  const streetPath = getAreaPath(municipality, street);
                  return {
                    id: street.id,
                    name: street.name,
                    path: streetPath,
                    json: `${streetPath}.json`,
                    nextJson: `${streetPath}/next.json`,
                  };
                }),
              }),
        };
      }),
    },
    { headers: publicJsonHeaders },
  );
}
