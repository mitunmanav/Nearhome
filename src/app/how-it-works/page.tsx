import type { Metadata } from "next";

import { moreParts, steps, tryParts } from "@/features/help/how";
import { Blocks, HelpPage, Section } from "@/features/help/parts";
import { StorySteps } from "@/features/help/story-steps";

export const metadata: Metadata = {
  title: "How it works",
  description: "One story from start to end: the parent sends a link, the grandparent stops before the ending, and the child calls to hear it.",
};

export default function HowItWorks() {
  return (
    <HelpPage
      title="How it works"
      intro="One story, from the first link to the family book. The grandparent is called Nani here. In the app it is the name your child uses."
      note="Nearhome is an early version. All of this is built, but most of it has not been used by a real family yet."
      parts={[...tryParts, ...steps, ...moreParts]}
    >
      {tryParts.map(({ id, title, blocks }) => (
        <Section key={id} id={id} title={title}>
          <Blocks blocks={blocks} />
        </Section>
      ))}
      <div className="border-t-2 border-line pt-7 lg:pt-9">
        <StorySteps steps={steps} />
      </div>
      {moreParts.map(({ id, title, blocks }) => (
        <Section key={id} id={id} title={title}>
          <Blocks blocks={blocks} />
        </Section>
      ))}
    </HelpPage>
  );
}
