import type { Metadata } from "next";

import { MyDraw } from "@/features/sample/my-draw";

export const metadata: Metadata = { title: "Draw your ending" };

export default function MyDrawPage() {
  return <MyDraw />;
}
