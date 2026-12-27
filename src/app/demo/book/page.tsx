import type { Metadata } from "next";

import { SampleBook, SampleBookFrame, SampleBookNote } from "@/features/sample/book";
import { ButtonLink } from "@/ui/button";

export const metadata: Metadata = { title: "Sample family book" };

/** The last step. The way on stands on top, because the book under it is long. */
export default function SampleBookPage() {
  return (
    <SampleBookFrame>
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-4xl md:text-5xl">Family book</h1>
          <SampleBookNote />
        </div>
        <ButtonLink href="/demo/try" data-next="" className="min-h-14 shrink-0 px-7 text-lg">
          Now tell your own
        </ButtonLink>
      </div>
      <SampleBook>
        <section className="mt-6 border-t-2 border-line pt-6">
          <h2 className="text-2xl">A book of your own family</h2>
          <p className="mt-2 text-soft">No email and no password.</p>
          <div className="mt-4">
            <ButtonLink href="/start" prefetch={false} look="plain">
              Start your family
            </ButtonLink>
          </div>
        </section>
      </SampleBook>
    </SampleBookFrame>
  );
}
