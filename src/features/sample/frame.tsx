import Link from "next/link";
import type { ReactNode } from "react";

import { Wordmark } from "@/ui/layout";
import { ThemeToggle } from "@/ui/theme-toggle";

import { mineSteps, steps as sampleSteps, type StepName } from "./sample";

type FrameStep = { name: StepName; href: string };

/** At bedtime the header and the steps fade with the buttons of that screen, and come back with them. */
const hushes = "transition-[color,opacity] duration-500 group-has-data-[hush=true]/page:opacity-0";

/**
 * Around the sample's screens. Like `Page`, with the steps as knots on one thread: beside the
 * content on a laptop, above it on a phone or tablet, and in the top line of a phone on its side.
 */
export function SampleFrame({
  step,
  children,
  mine = false,
  steps,
  heading,
}: {
  step?: StepName;
  children: ReactNode;
  mine?: boolean;
  /** Another sample story's steps. The crow and the visitor keep their own. */
  steps?: readonly FrameStep[];
  /** The name above another sample story's steps. */
  heading?: string;
}) {
  const list = steps ?? (mine ? mineSteps : sampleSteps);
  const title = heading ?? (mine ? "Your story" : "Sample family");
  return (
    <div className="group/page relative mx-auto flex min-h-dvh w-full max-w-[82rem] flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] [--above:10rem] md:px-10 md:[--above:12.5rem] lg:px-14 lg:[--above:9.5rem] short:pt-2 short:pb-4 short:[--above:4.75rem]">
      <header className={`mb-2 flex items-center justify-between gap-4 ${hushes} group-has-data-[night=true]/page:text-day group-has-data-[night=true]/page:[&_a]:text-day md:mb-4 lg:mb-8 short:mb-2`}>
        <Wordmark />
        <ThemeToggle className="group-has-data-[night=true]/page:bg-day/15 group-has-data-[night=true]/page:text-day group-has-data-[night=true]/page:shadow-[inset_0_0_0_1px_var(--color-day)] group-has-data-[night=true]/page:hover:text-day" />
      </header>
      {step ? (
        <div className="flex flex-1 flex-col gap-3 md:gap-6 lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-12">
          <Steps now={step} list={list} title={title} />
          <main className="flex min-w-0 flex-1 flex-col">{children}</main>
        </div>
      ) : (
        <main className="flex flex-1 flex-col">{children}</main>
      )}
    </div>
  );
}

function Steps({ now, list, title }: { now: StepName; list: readonly FrameStep[]; title: string }) {
  return (
    <nav aria-label={title} className={`${hushes} group-has-data-[night=true]/page:text-day lg:pt-6 short:absolute short:top-3 short:left-1/2 short:-translate-x-1/2`}>
      <p className="mb-3 hidden font-heading text-xl font-bold lg:block">{title}</p>
      <ol className="flex items-center justify-between lg:flex-col lg:items-stretch lg:justify-start short:justify-start">
        {list.map(({ name, href }, i) => {
          const here = name === now;
          return (
            // The thread from one knot to the next.
            <li
              key={href}
              className="relative flex items-center not-last:flex-1 after:mx-0.5 after:h-0 after:min-w-1 after:flex-1 after:border-t-2 after:border-dashed after:border-current after:opacity-30 last:after:hidden lg:not-last:flex-none lg:not-last:pb-4 lg:after:absolute lg:after:top-12 lg:after:bottom-1 lg:after:left-[0.95rem] lg:after:h-auto lg:after:min-w-0 lg:after:border-t-0 lg:after:border-l-2 short:not-last:flex-none"
            >
              <Link href={href} aria-current={here ? "step" : undefined} className="flex min-h-11 min-w-11 items-center gap-2 rounded-full text-current no-underline hover:underline">
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-full border-2 border-current text-sm font-semibold transition-colors duration-500 ${here ? "bg-ink text-sheet group-has-data-[night=true]/page:bg-day group-has-data-[night=true]/page:text-[#300c43]" : ""}`}
                >
                  {i + 1}
                </span>
                {/* A phone has room for one name only, and none on its side. */}
                <span className={`whitespace-nowrap max-[374px]:sr-only md:text-sm lg:text-base short:sr-only ${here ? "font-semibold" : "sr-only md:not-sr-only md:whitespace-nowrap!"}`}>{name}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
