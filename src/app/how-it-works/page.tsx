import type { Metadata } from "next";

import { moreParts, steps } from "@/features/help/how";
import { Blocks, HelpPage, Section } from "@/features/help/parts";
import { StorySteps } from "@/features/help/story-steps";
import { partsFor } from "@/features/help/text";
import { phoneSite } from "@/lib/sarvam/phone";

export const metadata: Metadata = {
  title: "For your own family",
  description: "How to set up a family of your own: the parent sends a link, the grandparent stops before the ending, and the child calls to hear it.",
};

/** Only what a family needs to set up its own. The walk through a sample story is the front page. */
export default function ForYourOwnFamily() {
  return (
    <HelpPage
      title="For your own family"
      intro="A parent sets it up, without an email or password. Grandparents and children only tap a link."
      note="Nearhome is an early version. All of this is built, but most of it has not been used by a real family yet."
      parts={[...steps, ...moreParts]}
    >
      <div id="own">
        <StorySteps steps={partsFor(steps, phoneSite())} />
      </div>
      {moreParts.map(({ id, title, blocks }) => (
        <Section key={id} id={id} title={title}>
          <Blocks blocks={blocks} />
        </Section>
      ))}
    </HelpPage>
  );
}
