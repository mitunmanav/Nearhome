import type { Metadata } from "next";

import { SampleBook, SampleBookFrame, SampleBookNote } from "@/features/sample/book";
import { ButtonLink } from "@/ui/button";

export const metadata: Metadata = { title: "Sample family book" };

export default function SampleBookPage() {
  return (
    <SampleBookFrame>
      <h1 className="text-4xl md:text-5xl">Family book</h1>
      <SampleBookNote />
      <SampleBook>
        <section className="mt-6 border-t-2 border-line pt-6">
          <h2 className="text-2xl">Now with your own voice?</h2>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row xl:flex-col">
            <ButtonLink href="/demo/try">Try your own voice</ButtonLink>
            <ButtonLink href="/demo/recipe" look="plain">
              Cook your own recipe
            </ButtonLink>
          </div>
        </section>
      </SampleBook>
    </SampleBookFrame>
  );
}
