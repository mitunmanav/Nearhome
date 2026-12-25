import type { Metadata } from "next";

import { SampleDraw } from "@/features/sample/draw";

export const metadata: Metadata = { title: "Draw the sample ending" };

export default function SampleDrawPage() {
  return <SampleDraw />;
}
