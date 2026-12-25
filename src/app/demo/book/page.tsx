import type { Metadata } from "next";

import { SampleBook } from "@/features/sample/book";
import { SampleFrame } from "@/features/sample/frame";
import { voiceNote } from "@/features/sample/sample";
import { ButtonLink } from "@/ui/button";

export const metadata: Metadata = { title: "Sample family book" };

export default function SampleBookPage() {
  return (
    <SampleFrame step="Family book">
      <h1 className="text-4xl md:text-5xl">Family book</h1>
      <p className="mt-1 mb-5 text-soft">{voiceNote}</p>
      <SampleBook>
        <section className="mt-6 border-t-2 border-line pt-6">
          <h2 className="text-2xl">Now with your own family?</h2>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row xl:flex-col">
            <ButtonLink href="/start">Start your family</ButtonLink>
            <ButtonLink href="/demo/try" look="plain">
              Try your own voice
            </ButtonLink>
            <ButtonLink href="/demo/recipe" look="plain">
              Cook from her handwriting
            </ButtonLink>
          </div>
        </section>
      </SampleBook>
    </SampleFrame>
  );
}
