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
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
