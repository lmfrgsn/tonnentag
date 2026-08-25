import { redirect } from "next/navigation";

export function GET(request: Request) {
  const postcode = new URL(request.url).searchParams.get("plz")?.trim() ?? "";
  if (!/^\d{5}$/.test(postcode)) redirect("/?error=postcode");
  redirect(`/${postcode}`);
}
