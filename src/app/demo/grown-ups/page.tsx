import type { Metadata } from "next";

import { teller } from "@/features/sample/sample";
import { SampleFrame } from "@/features/sample/frame";
import { SampleGrownUps } from "@/features/teaser/sample";
import { sampleTeaser } from "@/features/teaser/sample-teaser";
import { ButtonLink } from "@/ui/button";

export const metadata: Metadata = { title: "For grown-ups" };

/** "For grown-ups", without an account. Nothing is saved or sent, and "Call now" is the call between a visitor's own two phones. */
export default function SampleGrownUpsPage() {
  return (
    <SampleFrame>
      <div className="animate-page flex flex-1 flex-col">
        <div className="mb-5 md:mb-7">
          <h1 className="text-[2.2rem] leading-[1.05] md:text-5xl">Grown-ups get a story too</h1>
          <p className="mt-2 text-lg md:mt-3 md:text-xl">
            {teller} leaves her busy daughter {sampleTeaser.parent} a few seconds.
          </p>
        </div>
        <SampleGrownUps />
        <div className="mt-7 max-w-[62ch]">
          <p>
            It stops before the best part. To hear the rest, {sampleTeaser.parent} calls, now or at a time that suits {teller}.
          </p>
          <p className="mt-2 text-soft">
            Sample only. In your family, a grandparent records it on their own phone, from the private link a parent sends them. A parent cannot record it.
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/demo/try" look="plain" className="px-7">
            Try your own voice
          </ButtonLink>
          <ButtonLink href="/" look="quiet">
            Back to the sample family
          </ButtonLink>
        </div>
      </div>
    </SampleFrame>
  );
}
