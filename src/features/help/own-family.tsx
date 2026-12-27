"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** The nine steps for a family, closed at first, and opened by an address that points inside. */
export function OwnFamily({ count, children }: { count: number; children: ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const jump = () => {
      const raw = window.location.hash.slice(1);
      if (!raw) return;
      let id: string;
      try {
        id = decodeURIComponent(raw);
      } catch {
        return;
      }
      const target = document.getElementById(id);
      if (!target || !box.current?.contains(target)) return;
      box.current.open = true;
      target.scrollIntoView();
    };
    jump();
    window.addEventListener("hashchange", jump);
    return () => window.removeEventListener("hashchange", jump);
  }, []);

  return (
    <details ref={box} className="group">
      <summary className="flex min-h-14 w-full cursor-pointer list-none items-center justify-between gap-3 rounded-full border-2 border-ink bg-sheet px-5 select-none [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 truncate font-semibold">Show all {count} steps</span>
        <svg viewBox="0 0 24 24" className="size-6 shrink-0 transition-transform duration-150 group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      {children}
    </details>
  );
}
