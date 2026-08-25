import { homeScreenIconResponse } from "@/lib/home-screen-icon.tsx";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return homeScreenIconResponse(undefined, size.width);
}
