import type { Metadata } from "next";

import { SampleFrame } from "@/features/sample/frame";
import { child, steps, teller } from "@/features/sample/sample";
import { ButtonLink } from "@/ui/button";
import { StoryLoop } from "@/ui/story-loop";

export const metadata: Metadata = { title: "Sample family" };

const what = [
  `The room goes dark. ${teller} tells a story, and stops just before the ending.`,
  `In the morning ${child} reads it again, in English and in Hindi, and learns 3 words.`,
  `“And then?” Only ${teller} knows, so ${child} calls.`,
  "After the call, the child draws how it ended. You can draw too.",
  "Stories and drawings stay together, for the family only.",
];

/** Where a stranger starts. It says what comes, and that all of it is made up. */
export default function Sample() {
  return (
    <SampleFrame>
      <div className="grid flex-1 content-center gap-x-16 gap-y-8 lg:grid-cols-2">
        <div>
          <h1 className="text-[2.6rem] sm:text-5xl">Meet a sample family</h1>
          <p className="mt-3 max-w-[46ch] text-lg text-soft">
            {child} and {teller} are made up. Walk through one of their stories and see how Nearhome works. You need no account.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={steps[0].href}>Start with bedtime</ButtonLink>
            <ButtonLink href="/demo/try" look="plain">
              Try it with your voice
            </ButtonLink>
          </div>
          <div className="mx-auto mt-8 hidden max-w-md lg:mx-0 lg:block">
            <StoryLoop />
          </div>
        </div>
        <ol className="flex flex-col gap-5 self-center">
          {steps.map(({ name }, i) => (
            <li key={name} className="flex gap-4">
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-ink font-semibold">
                {i + 1}
              </span>
              <div>
                <h2 className="text-xl">{name}</h2>
                <p className="mt-0.5 text-soft">{what[i]}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </SampleFrame>
  );
}
