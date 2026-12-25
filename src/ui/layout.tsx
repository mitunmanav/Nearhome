import Link from "next/link";
import type { ReactNode } from "react";

import { clothLook } from "./art/cloth";
import { Hoop } from "./art/hoop";
import { clothOf, Place, type PlaceName } from "./art/places";

export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2 font-heading text-2xl font-bold text-current no-underline">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
        <path d="M24.5 23.5A11 11 0 1 1 27 16.5" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="27" cy="16.5" r="3.6" className="fill-lamp" />
      </svg>
      Nearhome
    </Link>
  );
}

type PageProps = {
  children: ReactNode;
  aside?: ReactNode;
  home?: string;
  wide?: boolean;
  /** Only for a narrow page: a picture as a band above it on a tablet, and as a whole side on a laptop. */
  place?: PlaceName;
};

const edges = "px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] short:pt-2 short:pb-4";

/**
 * The frame of a screen. One narrow column by itself, for a form or one single thing to do.
 * `wide` is for everything else: it uses a tablet and a laptop, and its content decides what stands side by side.
 */
export function Page({ children, aside, home, wide = false, place }: PageProps) {
  const header = (
    <header className="mb-6 flex items-center justify-between gap-4 transition-colors duration-500 group-has-data-[night=true]/page:text-day group-has-data-[night=true]/page:[&_a]:text-day short:mb-2">
      <Wordmark href={home} />
      {/* Words without a box line up with the edge below them. */}
      <div className="-mr-3 text-right min-[375px]:shrink-0 min-[375px]:[&_a]:whitespace-nowrap">{aside}</div>
    </header>
  );
  if (wide || !place) {
    return (
      <div className={`group/page mx-auto flex min-h-dvh w-full flex-col ${edges} ${wide ? "max-w-[82rem] [--above:7.75rem] md:px-10 lg:px-14 short:[--above:4.75rem]" : "max-w-xl"}`}>
        {header}
        <main className="flex flex-1 flex-col">{children}</main>
      </div>
    );
  }
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div aria-hidden="true" className={`sticky top-0 hidden h-dvh place-items-center text-day lg:grid short:hidden ${clothLook[clothOf(place)]}`}>
        <Hoop dark className="w-[min(72%,34rem)]">
          <Place name={place} />
        </Hoop>
      </div>
      <div className={`mx-auto flex min-h-dvh w-full max-w-xl flex-col lg:max-w-2xl lg:px-16 ${edges}`}>
        {header}
        <div aria-hidden="true" className={`stitched mb-8 hidden h-72 shrink-0 overflow-hidden rounded-3xl text-day md:block lg:hidden short:hidden ${clothLook[clothOf(place)]}`}>
          <Place name={place} className="size-full" />
        </div>
        <main className="flex flex-1 flex-col lg:justify-center lg:pb-16">{children}</main>
      </div>
    </div>
  );
}

/** For a screen with nothing on it yet. Says what will appear, and how to make it appear. The hoop is empty too. */
export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-5 rounded-3xl bg-sky px-6 py-7 sm:flex-row sm:items-center sm:gap-7 md:p-9">
      <Hoop done={0.25} className="w-24 sm:w-32" />
      <div className="min-w-0">
        <h3 className="text-2xl">{title}</h3>
        <div className="mt-1.5 max-w-[52ch] text-soft">{children}</div>
      </div>
    </div>
  );
}

/** Holds the place of something that is loading, at its real size, so nothing jumps. */
export function Waiting({ className = "", label }: { className?: string; label?: string }) {
  return <div role="status" aria-label={label ?? "Loading"} className={`animate-breathe rounded-3xl bg-line ${className}`} />;
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="animate-arrive rounded-2xl bg-alarm/10 px-4 py-3 font-medium text-alarm">
      {children}
    </p>
  );
}
