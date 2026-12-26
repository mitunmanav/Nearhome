import type { Metadata } from "next";

import { MyCall } from "@/features/sample/my-call";

export const metadata: Metadata = { title: "Call for the ending" };

export default function MyCallPage() {
  return <MyCall />;
}
