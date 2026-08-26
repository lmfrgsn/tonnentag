export const PRIMARY_SITE_URL = "https://www.tonnentag.com";

export function getSiteUrl(): URL {
  const configured = process.env.SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL;
  try {
    return new URL(
      configured ??
        (process.env.NODE_ENV === "production"
          ? PRIMARY_SITE_URL
          : "http://localhost:3000"),
    );
  } catch {
    return new URL(
      process.env.NODE_ENV === "production"
        ? PRIMARY_SITE_URL
        : "http://localhost:3000",
    );
  }
}
