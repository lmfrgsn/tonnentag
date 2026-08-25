import type { CollectionType } from "./domain.ts";

export const BIN_COLORS: Record<CollectionType, string> = {
  residual: "#3f4642",
  organic: "#835238",
  paper: "#2f6da5",
  yellow: "#e5bc2e",
  unknown: "#737873",
};

export const DEFAULT_BIN_COLOR = "#20211e";

export function isCollectionType(value: string): value is CollectionType {
  return Object.hasOwn(BIN_COLORS, value);
}

export function getBinColor(type?: CollectionType) {
  return type ? BIN_COLORS[type] : DEFAULT_BIN_COLOR;
}

export function renderBinIconSvg(type?: CollectionType) {
  const color = getBinColor(type);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" role="img">
  <rect x="6" y="4" width="20" height="4" rx="2" fill="${color}"/>
  <path d="M8 8h16v15.5a4.5 4.5 0 0 1-4.5 4.5h-7A4.5 4.5 0 0 1 8 23.5V8Z" fill="${color}"/>
  <rect x="12" y="13" width="8" height="2.5" rx="1.25" fill="#fff" opacity=".5"/>
  <circle cx="22.5" cy="26.5" r="2.5" fill="#20211e"/>
</svg>`;
}

export function binIconResponse(type?: CollectionType) {
  return new Response(renderBinIconSvg(type), {
    headers: {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "Content-Type": "image/svg+xml",
    },
  });
}
