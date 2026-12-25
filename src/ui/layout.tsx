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

/** One column that suits a phone first, and stays readable on a laptop. */
export function Page({ children, aside, home }: { children: ReactNode; aside?: ReactNode; home?: string }) {
  return (
    <div className="group/page mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <header className="mb-6 flex items-center justify-between gap-4 transition-colors duration-500 group-has-data-[night=true]/page:text-day group-has-data-[night=true]/page:[&_a]:text-day">
        <Wordmark href={home} />
        {aside}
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
