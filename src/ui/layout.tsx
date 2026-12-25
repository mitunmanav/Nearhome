import Link from "next/link";
import type { ReactNode } from "react";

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

/**
 * The frame of a screen. One narrow column by itself, for a form or one single thing to do.
 * `wide` is for everything else: it uses a tablet and a laptop, and its content decides what stands side by side.
 */
export function Page({ children, aside, home, wide = false }: { children: ReactNode; aside?: ReactNode; home?: string; wide?: boolean }) {
  return (
    <div className={`group/page mx-auto flex min-h-dvh w-full flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] short:pt-2 short:pb-4 ${wide ? "max-w-6xl md:px-10" : "max-w-xl"}`}>
      <header className="mb-6 short:mb-2 flex items-center justify-between gap-4 transition-colors duration-500 group-has-data-[night=true]/page:text-day group-has-data-[night=true]/page:[&_a]:text-day">
        <Wordmark href={home} />
        {/* Words without a box line up with the edge below them. */}
        <div className="-mr-5 md:-mr-6">{aside}</div>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}

/** For a screen with nothing on it yet. Says what will appear, and how to make it appear. */
export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-3xl border-2 border-dashed border-line px-5 py-7">
      <h3 className="text-xl">{title}</h3>
      <div className="mt-1.5 text-soft">{children}</div>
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
