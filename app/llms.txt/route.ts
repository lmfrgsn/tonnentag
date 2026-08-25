import { createLlmsText } from "@/lib/agent-docs.ts";
import { getSiteUrl } from "@/lib/site.ts";

export function GET() {
  const body = createLlmsText(getSiteUrl().toString());
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
