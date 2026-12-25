import Link from "next/link";
import type { ReactNode } from "react";

import { ButtonLink } from "@/ui/button";
import { Wordmark } from "@/ui/layout";

import { steps, type StepName } from "./sample";

/**
 * Around the sample's screens. Like `Page`, but it uses a wide screen: the steps stand beside
 * the content on a laptop, and above it on a phone or tablet.
 */
export function SampleFrame({ step, children }: { step?: StepName; children: ReactNode }) {
  return (
    <div className="group/page mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] md:px-10">
      <header className="mb-2 md:mb-4 flex items-center justify-between gap-4 transition-colors duration-500 group-has-data-[night=true]/page:text-day group-has-data-[night=true]/page:[&_a]:text-day lg:mb-8">
        <Wordmark />
        <ButtonLink href="/start" look="quiet" className="-mr-5 md:-mr-6 min-[375px]:whitespace-nowrap">
          Start your family
        </ButtonLink>
      </header>
      {step ? (
        <div className="flex flex-1 flex-col gap-3 md:gap-5 lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-16">
          <Steps now={step} />
          <main className="flex min-w-0 flex-1 flex-col">{children}</main>
        </div>
      ) : (
        <main className="flex flex-1 flex-col">{children}</main>
      )}
    </div>
  );
}

function Steps({ now }: { now: StepName }) {
  return (
    <nav aria-label="Sample family" className="transition-colors duration-500 group-has-data-[night=true]/page:text-day lg:pt-6">
      <p className="mb-2 hidden font-semibold lg:block">Sample family</p>
      <ol className="flex items-center md:justify-between lg:flex-col lg:items-stretch">
        {steps.map(({ name, href }, i) => {
          const here = name === now;
          return (
            <li key={href}>
              <Link href={href} aria-current={here ? "step" : undefined} className="flex min-h-11 min-w-11 items-center gap-2 rounded-full text-current no-underline hover:underline">
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-full border-2 border-current text-sm font-semibold ${here ? "bg-ink text-sheet group-has-data-[night=true]/page:bg-day group-has-data-[night=true]/page:text-ink" : ""}`}
                >
                  {i + 1}
                </span>
                {/* A phone has room for one name only. */}
                <span className={`min-[375px]:whitespace-nowrap md:text-sm lg:text-base ${here ? "pr-1 font-semibold" : "sr-only md:not-sr-only"}`}>{name}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
