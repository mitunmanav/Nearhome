import Link from "next/link";
import type { ReactNode } from "react";

import { LogoMark } from "./icons";
import { ThemeToggle } from "./theme-toggle";

export function Wordmark({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`group inline-flex min-h-11 items-center gap-2 font-heading text-2xl font-bold text-current no-underline ${className}`}>
      <LogoMark className="size-9 text-leaf transition-transform duration-300 ease-settle group-hover:-rotate-6 group-hover:scale-105" />
      Nearhome
    </Link>
  );
}

type PageProps = {
  children: ReactNode;
  aside?: ReactNode;
  home?: string;
  wide?: boolean;
  /** Only for a narrow page: V4 artwork beside it on a laptop. */
  place?: string;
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
      <div className="flex items-center gap-2 text-right min-[375px]:shrink-0 min-[375px]:[&_a]:whitespace-nowrap">
        {aside}
        <ThemeToggle className="group-has-data-[night=true]/page:hidden" />
      </div>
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
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-4 lg:px-6">
      <div aria-hidden="true" className="relative sticky top-0 hidden h-dvh items-center py-6 lg:flex short:hidden">
        <div className="relative isolate h-full w-full overflow-hidden rounded-[2.5rem] bg-[#d5b2fa]">
          <div className="absolute inset-0 -z-10 bg-[url('/nearhome/scene.webp')] bg-cover bg-center" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#300c43]/80 via-[#300c43]/10 to-transparent" />
          <p className="absolute inset-x-8 bottom-9 font-heading text-3xl leading-[1.08] font-bold tracking-[-0.02em] text-balance text-day">
            Stories that stop before the ending.
          </p>
        </div>
      </div>
      <div className={`mx-auto flex min-h-dvh w-full max-w-xl flex-col lg:max-w-2xl lg:px-10 ${edges}`}>
        {header}
        <main className="flex flex-1 flex-col lg:justify-center lg:pb-16">{children}</main>
      </div>
    </div>
  );
}

/** For a screen with nothing on it yet. Says what will appear, and how to make it appear. */
export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-5 rounded-[1.75rem] bg-sky px-6 py-7 sm:flex-row sm:items-center sm:gap-6 md:p-9">
      <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-full bg-sheet text-leaf shadow-[0_3px_10px_#4626691a]">
        <LogoMark className="w-9" />
      </span>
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
