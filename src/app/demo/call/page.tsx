import type { Metadata } from "next";

import { PhoneMark } from "@/features/call/call-screen";
import { SampleFrame } from "@/features/sample/frame";
import { child, teller } from "@/features/sample/sample";
import { ButtonLink } from "@/ui/button";

export const metadata: Metadata = { title: "Sample call" };

/** Says what a call is, and makes none. The real call screen would ask for the microphone. */
export default function SampleCallPage() {
  return (
    <SampleFrame step="The call">
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
      <div data-night className="flex flex-1 flex-col justify-center gap-8 text-day md:flex-row md:items-center md:justify-start md:gap-12">
        <span className="grid size-28 shrink-0 place-items-center rounded-full border-4 border-lamp text-lamp md:size-40">
          <PhoneMark big />
        </span>
        <div className="max-w-[44ch]">
          <h1 className="text-[2.4rem]">Here {teller} would pick up</h1>
          <p className="mt-3 text-xl">
            In a real family this rings the grandparent&apos;s phone. {teller} tells {child} the ending, and nobody else listens. No AI joins, and nothing is recorded.
          </p>
          <p className="mt-3 text-lg text-day/80">This is a sample, so nobody is rung and your microphone stays off. We don&apos;t tell the ending either. Draw what you think happened.</p>
          <ButtonLink href="/demo/draw" className="mt-7 min-h-16 px-8 text-xl">
            Draw the ending
          </ButtonLink>
          <p className="mt-3 text-day/80">Your drawing stays in this browser.</p>
        </div>
      </div>
    </SampleFrame>
  );
}
