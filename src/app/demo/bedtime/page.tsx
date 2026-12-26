import type { Metadata, Viewport } from "next";

import { SampleBedtime } from "@/features/sample/bedtime";

export const metadata: Metadata = { title: "Sample bedtime" };
export const viewport: Viewport = { themeColor: "#231833" };

export default function SampleBedtimePage() {
  return <SampleBedtime />;
}
