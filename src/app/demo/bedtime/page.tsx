import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";

import { SampleBedtime } from "@/features/sample/bedtime";

export const metadata: Metadata = { title: "Sample bedtime" };
export const viewport: Viewport = { themeColor: "#231833" };

export default function SampleBedtimePage() {
  preload("/nearhome/pages.webp", { as: "image", fetchPriority: "high" });
  return <SampleBedtime />;
}
