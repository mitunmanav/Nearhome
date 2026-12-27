"use client";

import { useState } from "react";

import { teller } from "@/features/sample/sample";
import { elderText } from "@/features/story/elder-text";
import { Hoop } from "@/ui/art/hoop";
import { NaniPicture } from "@/ui/art/scenes";

import { PlanLine } from "./plan-line";
import { sampleTeaser } from "./sample-teaser";
import { TeaserCard } from "./teaser-card";
import { indiaZone, whenText } from "./times";
import { useZone } from "./use-zone";

const sentAt = new Date(Date.now() - 2 * 3600_000).toISOString();

/** The parent's page and the grandparent's screen side by side, joined by one made-up plan. */
export function SampleGrownUps() {
  const [callAt, setCallAt] = useState<string | null>(null);
  const zone = useZone();
  const s = sampleTeaser;
  const say = s.file
    ? `This is a sample. Voice by Sarvam. In your family, it is your real grandparent. Nothing is sent from here. “Call now” is a real call between two phones of yours.`
    : `This sample has no voice yet, so there is nothing to play. Here ${teller} says: “${s.english}” In your family, you hear the real voice. Nothing is sent from here. “Call now” is a real call between two phones of yours.`;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-10">
      <section aria-label={`${s.parent}'s family page`}>
        <p className="mb-2 font-semibold text-soft">{s.parent}&apos;s family page</p>
        <TeaserCard
          elder={{ id: "sample-nani", name: teller, language: s.language, phone: null, callsOff: false }}
          teaser={{ id: "sample-teaser", url: s.file, seconds: s.seconds, sentAt, heard: false }}
          times={{ parts: s.parts, zone: indiaZone }}
          plan={null}
          callHref="/demo/ring"
          pretend={{ say, onPlan: setCallAt }}
        />
        <details className="mt-4 rounded-3xl bg-sheet px-5 py-4">
          <summary className="min-h-11 cursor-pointer font-semibold text-leaf">Read the note</summary>
          <p lang="hi" className="mt-2 text-lg">
            “{s.words}”
          </p>
          <p className="mt-2 text-soft">“{s.english}”</p>
        </details>
      </section>
      <section aria-label={`${teller}'s screen`} className="rounded-3xl bg-sky p-5 md:p-7">
        <p className="mb-3 font-semibold text-soft">{teller}&apos;s screen</p>
        <div className="flex items-center gap-4">
          <Hoop className="w-20 shrink-0 md:w-24">
            <NaniPicture />
          </Hoop>
          <p className="text-lg">
            {teller} recorded it in Hindi, and stopped before the best part. She is usually free in the evening.
          </p>
        </div>
        <div className="mt-5" lang="hi">
          {callAt ? (
            <>
              <PlanLine language={s.language} plans={[{ id: "sample-plan", callAt, caller: "प्रिया" }]} />
              <p lang="en" className="-mt-3 text-soft">
                “{s.parent} will call: {zone ? whenText(new Date(callAt), { lang: "en-IN", zone, words: elderText("en-IN").text.teaser }) : "…"}”
              </p>
            </>
          ) : (
            <p lang="en" className="rounded-3xl bg-sheet px-5 py-4 text-soft">
              Pick a time under “Call later”. It shows here, on {teller}&apos;s screen, in her own language.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
