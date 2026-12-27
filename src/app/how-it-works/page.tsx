import type { Metadata } from "next";

import { moreParts, steps, tryParts } from "@/features/help/how";
import { OwnFamily } from "@/features/help/own-family";
import { Blocks, HelpPage, Section } from "@/features/help/parts";
import { PictureSteps } from "@/features/help/picture-steps";
import { StorySteps } from "@/features/help/story-steps";

export const metadata: Metadata = {
  title: "How it works",
  description: "One story from start to end: the parent sends a link, the grandparent stops before the ending, and the child calls to hear it.",
};

export default function HowItWorks() {
  return (
    <HelpPage
      title="How it works"
      intro="One story, from bedtime to the family book. Nani and Meera are made up, and you need no account."
      parts={[
        { id: "story", title: "One story in five steps" },
        ...tryParts,
        { id: "own", title: "For your own family" },
        ...moreParts,
      ]}
    >
      <Section id="story" title="One story in five steps" stacked>
        <PictureSteps />
      </Section>
      {tryParts.map(({ id, title, blocks }) => (
        <Section key={id} id={id} title={title}>
          <Blocks blocks={blocks} />
        </Section>
      ))}
      <Section id="own" title="For your own family" stacked>
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <p className="max-w-[66ch] text-pretty">A parent sets it up, without an email or password. Grandparents and children only tap a link.</p>
            <p className="max-w-[66ch] text-pretty text-soft">Nearhome is an early version. All of this is built, but most of it has not been used by a real family yet.</p>
          </div>
          <OwnFamily count={steps.length}>
            <StorySteps steps={steps} />
          </OwnFamily>
        </div>
      </Section>
      {moreParts.map(({ id, title, blocks }) => (
        <Section key={id} id={id} title={title}>
          <Blocks blocks={blocks} />
        </Section>
      ))}
    </HelpPage>
  );
}
