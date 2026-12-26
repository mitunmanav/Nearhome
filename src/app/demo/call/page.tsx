import type { Metadata } from "next";
import Link from "next/link";

import { PracticeCall } from "@/features/sample/practice";
import { AskQuestions } from "@/features/sample/questions";
import { SampleFrame } from "@/features/sample/frame";
import { child, sampleQuestions, sampleStory, teller } from "@/features/sample/sample";
import { Hoop } from "@/ui/art/hoop";
import { NaniPicture } from "@/ui/art/scenes";
import { ButtonLink } from "@/ui/button";

export const metadata: Metadata = { title: "Sample call" };

/** Says what a call is, and makes none. The real call screen would ask for the microphone. */
export default function SampleCallPage() {
  // Only whether practice is set up crosses to the browser, never a setting's value.
  const practice = Boolean(
    process.env.SARVAM_AGENTS_KEY && process.env.SARVAM_AGENTS_ORG && process.env.SARVAM_AGENTS_WORKSPACE && process.env.SARVAM_AGENTS_APP,
  );
  const draw = (
    <div className="flex flex-wrap items-center gap-3">
      <ButtonLink
        href="/demo/draw"
        look={practice ? "plain" : "main"}
        className={practice ? "min-h-13 px-7 text-lg short:min-h-12 short:text-base" : "min-h-16 px-8 text-xl short:min-h-13"}
      >
        Draw the ending
      </ButtonLink>
    </div>
  );
  const ways = (
    <div className="flex flex-col gap-2">
      {draw}
      <p className="text-sm text-day/80">Your drawing stays in this browser.</p>
      <p className="mt-1 text-base md:text-lg short:text-sm">
        Have a second phone or computer near you?{" "}
        <Link href="/demo/ring" className="font-semibold text-lamp underline underline-offset-4">
          Try a real call between the two
        </Link>
      </p>
      <p className="max-w-[56ch] text-sm text-day/80">
        No AI joins the real call between two phones, and nothing is recorded.{practice ? " This is about the real call, not the practice." : ""}
      </p>
    </div>
  );

  return (
    <SampleFrame step="The call">
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
      <div data-night className="flex flex-1 flex-col gap-4 text-day md:gap-5 short:gap-2">
        <div className="flex items-center gap-4 md:gap-6 short:gap-3">
          <Hoop dark className="w-20 shrink-0 sm:w-24 md:w-36 short:w-16">
            <NaniPicture />
          </Hoop>
          <div className="min-w-0 max-w-[44ch]">
            <h1 className="text-[2rem] leading-[1.05] md:text-5xl lg:text-6xl short:text-2xl">Here {teller} would pick up</h1>
            <p className="mt-2 text-sm text-day/85 md:text-lg short:mt-1 short:text-sm">
              In a real family this rings the grandparent&apos;s phone. {teller} tells {child} the ending, and nobody else listens.
            </p>
          </div>
        </div>

        <AskQuestions teller={teller} language={sampleStory.language} questions={sampleQuestions} />

        <PracticeCall enabled={practice} language={sampleStory.language} title={sampleStory.title} teller={teller} questions={sampleQuestions} ways={draw} />

        {ways}
      </div>
    </SampleFrame>
  );
}
