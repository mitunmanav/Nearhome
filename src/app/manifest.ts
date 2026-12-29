import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nearhome",
    short_name: "Nearhome",
    description: "Grandparents start a story in their own language. Kids call to hear how it ends.",
    start_url: "/open",
    display: "standalone",
    background_color: "#fffbf6",
    theme_color: "#fffbf6",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      // Android cuts its own shape out of this one, so the colour goes to the edge.
      { src: "/icon-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
