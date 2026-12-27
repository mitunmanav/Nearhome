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
        <div className="mb-6 max-w-[52ch] md:mb-9">
          <h1 className="text-[2.2rem] leading-[1.05] md:text-5xl">Grown-ups get a story too</h1>
          <p className="mt-3 text-lg md:text-xl">
            {sampleTeaser.parent} is {teller}&apos;s daughter, and busy. So {teller} leaves her a few seconds that stop before the best part. To hear the rest, {sampleTeaser.parent} calls, now or at a time that suits {teller}.
          </p>
          <p className="mt-2 max-w-[46ch] text-base leading-snug text-soft">
            Sample only. In your family, a grandparent records it on their own phone, from the private link a parent sends them. A parent cannot record it.
          </p>
        </div>
        <SampleGrownUps />
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/demo/try" className="px-7">
            Try your own voice
          </ButtonLink>
          <ButtonLink href="/demo" look="quiet">
            Back to the sample family
          </ButtonLink>
        </div>
      </div>
    </SampleFrame>
  );
}
