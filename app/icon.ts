import { binIconResponse } from "@/lib/bin-icon.ts";

export const size = { width: 32, height: 32 };
export const contentType = "image/svg+xml";

export default function Icon() {
  return binIconResponse();
}
