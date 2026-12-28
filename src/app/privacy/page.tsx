import type { Metadata } from "next";

import { Blocks, HelpPage, Section } from "@/features/help/parts";
import { privacyChanged, privacyParts } from "@/features/help/privacy";
import { partsFor } from "@/features/help/text";
import { helperNumber } from "@/lib/sarvam/phone";

export const metadata: Metadata = {
  title: "Privacy",
  description: "Who can see your family's stories, which companies get what, and how to delete it all. In plain words.",
};

export default function Privacy() {
  const parts = partsFor(privacyParts, Boolean(helperNumber()));
  return (
    <HelpPage title="Privacy" intro="What Nearhome keeps of your family, who can see it, and how to remove it." note={`Last changed on ${privacyChanged}.`} parts={parts}>
      {parts.map(({ id, title, blocks }) => (
        <Section key={id} id={id} title={title}>
          <Blocks blocks={blocks} />
        </Section>
      ))}
    </HelpPage>
  );
}
