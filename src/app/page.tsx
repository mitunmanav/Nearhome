import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";

import { Landing } from "@/features/landing/landing";

import "./landing.css";

export const metadata: Metadata = {
  title: { absolute: "Nearhome — Stories that stop before the ending" },
  description: "Grandparents start a story in their own language. Kids listen at bedtime, then call to hear the ending.",
};

// The home browser bar is one tag made and kept by the theme script, never a second React-managed one.
export const viewport: Viewport = { themeColor: [] };

export default function Welcome() {
  // The big picture first, and only the file that this screen shows. The same split is in landing.css.
  preload("/nearhome/scene-phone.webp", { as: "image", fetchPriority: "high", media: "(max-width:639px) and (orientation:portrait)" });
  preload("/nearhome/scene.webp", { as: "image", fetchPriority: "high", media: "(min-width:640px), (orientation:landscape)" });
  return <Landing />;
}
