import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/:postcode(\\d{5})/:municipality/:street/next.json",
          destination: "/data-next/:postcode/:municipality/:street",
        },
        {
          source: "/:postcode(\\d{5})/:municipality/next.json",
          destination: "/data-next/:postcode/:municipality",
        },
        {
          source: "/:postcode(\\d{5})/next.json",
          destination: "/data-next/:postcode",
        },
        {
          source: "/:postcode(\\d{5})/:municipality/:street.json",
          destination: "/data/:postcode/:municipality/:street",
        },
        {
          source: "/:postcode(\\d{5})/:municipality.json",
          destination: "/data/:postcode/:municipality",
        },
        { source: "/:postcode(\\d{5}).json", destination: "/data/:postcode" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
