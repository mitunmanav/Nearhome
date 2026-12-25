"use client";

import { useEffect, useRef, useState } from "react";

type Props = { parts: { id: string; title: string }[] };

/** A little below the place where a jump lands, see `landing`. */
const readingLine = 140;

/** The part that is being read: the last one whose top has passed the reading line. */
function useHere(parts: Props["parts"]) {
  const [here, setHere] = useState(parts[0].id);
  useEffect(() => {
    const look = () => {
      const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const passed = parts.filter(({ id }) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= readingLine);
      setHere((atEnd ? parts.at(-1) : passed.at(-1))?.id ?? parts[0].id);
    };
    look();
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", look);
    return () => {
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", look);
    };
  }, [parts]);
  return here;
}

/** The way around a long page. Beside the text on a laptop, and a menu that stays on top on a phone or tablet. */
export function Contents({ parts }: Props) {
  const here = useHere(parts);
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (event: Event) => {
      if (menu.current?.open && !menu.current.contains(event.target as Node)) menu.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const links = parts.map(({ id, title }) => (
    <li key={id}>
      <a
        href={`#${id}`}
        // Only the menu has something to close.
        onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
        aria-current={id === here ? "location" : undefined}
        className="flex min-h-11 items-center rounded-xl px-3 py-1.5 leading-snug text-soft no-underline hover:text-ink hover:underline aria-[current]:bg-line/60 aria-[current]:font-semibold aria-[current]:text-ink"
      >
        {title}
      </a>
    </li>
  ));

  return (
    <>
      <nav aria-label="On this page" className="sticky top-6 -ml-3 hidden max-h-[calc(100dvh-3rem)] self-start overflow-y-auto p-1 lg:block">
        <ul>{links}</ul>
      </nav>

      <nav aria-label="On this page" className="sticky top-0 z-10 -mx-5 bg-day px-5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 md:-mx-10 md:px-10 lg:hidden short:pt-1 short:pb-1">
        <details
          ref={menu}
          className="group relative"
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !menu.current?.open) return;
            menu.current.open = false;
            menu.current.querySelector("summary")?.focus();
          }}
        >
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-full border-2 border-ink bg-sheet px-5 select-none short:min-h-11 [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 truncate">
              <span className="text-soft">On this page: </span>
              <span className="font-semibold">{parts.find(({ id }) => id === here)?.title}</span>
            </span>
            <svg viewBox="0 0 24 24" className="size-6 shrink-0 transition-transform duration-150 group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </summary>
          <ul className="absolute inset-x-0 top-full mt-2 max-h-[70dvh] overflow-y-auto overscroll-contain rounded-3xl border-2 border-ink bg-sheet p-2 md:columns-2 md:gap-2 md:*:break-inside-avoid">
            {links}
          </ul>
        </details>
      </nav>
    </>
  );
}
