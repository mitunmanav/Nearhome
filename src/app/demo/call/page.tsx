import type { Metadata } from "next";
import Link from "next/link";


import { SampleFrame } from "@/features/sample/frame";
import { child, teller } from "@/features/sample/sample";
import { Hoop } from "@/ui/art/hoop";
import { NaniPicture } from "@/ui/art/scenes";
import { ButtonLink } from "@/ui/button";

export const metadata: Metadata = { title: "Sample call" };

/** Says what a call is, and makes none. The real call screen would ask for the microphone. */
export default function SampleCallPage() {
  return (
    <SampleFrame step="The call">
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
      <div data-night className="flex flex-1 flex-col justify-center gap-6 text-day md:items-center md:gap-10 md:text-center lg:flex-row lg:justify-start lg:gap-16 lg:text-left short:flex-row short:items-center short:gap-8 short:text-left">
        <Hoop dark className="w-[min(60vw,28dvh)] md:w-[min(24rem,40dvh)] lg:w-[min(30rem,58dvh,38vw)] short:w-[min(16rem,62dvh)]">
          <NaniPicture />
        </Hoop>
        <div className="max-w-[44ch]">
          <h1 className="text-[2.4rem] leading-[1.05] md:text-6xl lg:text-[3.6rem] short:text-3xl">Here {teller} would pick up</h1>
          <p className="mt-3 text-lg md:text-xl short:mt-2 short:text-base">
            In a real family this rings the grandparent&apos;s phone. {teller} tells {child} the ending, and nobody else listens. No AI joins, and nothing is recorded.
          </p>
          <p className="mt-3 text-day/80 md:text-lg short:mt-2 short:text-base">This is a sample, so nobody is rung and your microphone stays off. We don&apos;t tell the ending either. Draw what you think happened.</p>
          <ButtonLink href="/demo/draw" className="mt-6 min-h-16 px-8 text-xl short:mt-3 short:min-h-13">
            Draw the ending
          </ButtonLink>
          <p className="mt-3 text-day/80">Your drawing stays in this browser.</p>
          <p className="mt-5 text-lg short:mt-3 short:text-base">
            Have a second phone or computer near you?{" "}
            <Link href="/demo/ring" className="font-semibold text-lamp underline underline-offset-4">
              Try a real call between the two
            </Link>
          </p>
        </div>
      </div>
    </SampleFrame>
  );
}
