"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { clearHomeThemeColor, syncHomeThemeColor } from "./theme";

/** Keeps the homepage's one browser-bar tag in step across client-side moves to and from it. */
export function ThemeColor() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === "/") syncHomeThemeColor(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
    else clearHomeThemeColor();
  }, [pathname]);

  return null;
}
