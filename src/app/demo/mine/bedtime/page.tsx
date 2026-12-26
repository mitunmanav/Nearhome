import type { Metadata, Viewport } from "next";

import { MyBedtime } from "@/features/sample/my-bedtime";

export const metadata: Metadata = { title: "Your bedtime story" };
export const viewport: Viewport = { themeColor: "#231833" };

export default function MyBedtimePage() {
  return <MyBedtime />;
}
