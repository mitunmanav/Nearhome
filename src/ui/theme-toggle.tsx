"use client";

import { useEffect, useState } from "react";

import { ThemeIcon } from "./icons";
import { nextTheme, THEME_CHANGED, THEME_EVENT, themeButtonScript, themeLabel, type Theme } from "./theme";

function readTheme(): Theme {
  return typeof document !== "undefined" && document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** Switches between the light and evening palette, and remembers the choice on this phone. */
export function ThemeToggle({ id, className = "" }: { id?: string; className?: string }) {
  const [theme, setTheme] = useState<Theme>(readTheme);

  useEffect(() => {
    const sync = () => setTheme(readTheme());
    window.addEventListener(THEME_CHANGED, sync);
    return () => window.removeEventListener(THEME_CHANGED, sync);
  }, []);

  function flip() {
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: nextTheme(readTheme()) }));
  }

  const label = themeLabel(theme);
  return (
    <>
      <button
        id={id}
        type="button"
        data-theme-toggle=""
        onClick={flip}
        aria-label={label}
        title={label}
        className={`grid size-11 shrink-0 place-items-center rounded-full bg-sheet text-ink shadow-[inset_0_0_0_1px_var(--color-line)] transition-colors hover:text-leaf [&_svg]:size-5 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:stroke-[1.9] [&_svg]:[stroke-linecap:round] ${className}`}
      >
        <ThemeIcon />
      </button>
      <span hidden suppressHydrationWarning dangerouslySetInnerHTML={{ __html: `<script>${themeButtonScript}</script>` }} />
    </>
  );
}
