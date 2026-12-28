import type { Metadata } from "next";

import { groups } from "@/features/help/faq";
import { Blocks, Heading, HelpPage, landing, Section } from "@/features/help/parts";
import { partsFor } from "@/features/help/text";
import { helperNumber } from "@/lib/sarvam/phone";

export const metadata: Metadata = {
  title: "Questions and answers",
  description: "Links, languages, lost internet, calls that don't connect, who can hear a recording, and how to remove things.",
};

/** The answers are always open. So the browser's search finds them, and a shared address shows its answer at once. */
export default function Faq() {
  const hasPhone = Boolean(helperNumber());
  return (
    <HelpPage title="Questions and answers" intro="Short answers for families. Nearhome is an early version, so some of them are “not yet”." parts={groups}>
      {groups.map(({ id, title, questions }) => (
        <Section key={id} id={id} title={title}>
          <div className="flex flex-col gap-7">
            {partsFor(questions, hasPhone).map((question) => (
              <article key={question.id} id={question.id} className={landing}>
                <Heading id={question.id} level={3} className="mb-1.5 text-xl">
                  {question.title}
                </Heading>
                <Blocks blocks={question.blocks} />
              </article>
            ))}
          </div>
        </Section>
      ))}
    </HelpPage>
  );
}
