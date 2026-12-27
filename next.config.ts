import type { NextConfig } from "next";

import { contentSecurityPolicy } from "./src/lib/csp";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async redirects() {
    // The sample family used to have a page of its own, and posts still link to it. Only the bare address moves.
    return [{ source: "/demo", destination: "/", permanent: false }];
  },
  async headers() {
    return [
      {
        // The V4 art and fonts keep their names; a week of fresh cache saves a check on every visit.
        source: "/nearhome/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        // The sample voices and pictures keep their names too; a day of fresh cache and a week to refresh.
        source: "/sample/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          // Private links carry a secret in the address, so never pass it on to other sites.
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "microphone=(self), camera=(self), geolocation=(), payment=(), usb=()" },
          { key: "Content-Security-Policy", value: contentSecurityPolicy() },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        ],
      },
      {
        // Routes that set their own cache header keep it; the rest never cache.
        source: "/api/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
};

export default nextConfig;
