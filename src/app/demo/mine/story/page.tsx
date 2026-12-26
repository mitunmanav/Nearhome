import type { Metadata } from "next";

import { MyCards } from "@/features/sample/my-cards";

export const metadata: Metadata = { title: "Your story" };

export default function MyStoryPage() {
  return <MyCards />;
}
