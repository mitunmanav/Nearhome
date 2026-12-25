import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { waitingQuestions } from "@/features/ask/queries";
import { TellRoom } from "@/features/ask/tell-room";
import { newestDrawing } from "@/features/book/queries";
import { callProps } from "@/features/call/call-props";
import { childrenFor } from "@/features/family/names";
import { requireRole } from "@/features/family/queries";
import { elderText } from "@/features/story/elder-text";
import { RemoveButton } from "@/features/story/remove-button";
import { serverClient } from "@/lib/supabase/server";
import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Tell a story" };

/** The grandparent's screen. A parent can open it too, to record with a grandparent beside them. */
export default async function TellPage({ searchParams }: PageProps<"/tell">) {
  const { me, people } = await requireRole("grandparent", "parent");
  const { for: wanted } = await searchParams;
  const isParent = me.role === "parent";
  const teller = isParent ? people.find((p) => p.role === "grandparent" && p.id === wanted) : me;
  if (!teller) redirect("/home");
  // As the grandparent reads it, also when a parent holds the phone for them.
  const { childName, several } = childrenFor(teller, people);

  const db = await serverClient();
  const [questions, drawing, { data: told }] = await Promise.all([
    waitingQuestions(teller.id),
    isParent ? null : newestDrawing().catch(() => null),
    db
      .from("stories")
      .select("id, kind, status, created_at")
      .eq("teller_id", teller.id)
      .neq("status", "uploading")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const { text, lang } = elderText(teller.language);
  const day = new Intl.DateTimeFormat(teller.language, { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

  return (
    <Page home="/open" aside={isParent && <ButtonLink href="/home" look="quiet">Back to family</ButtonLink>}>
      <TellRoom
        questions={questions ?? []}
        drawing={drawing}
        ownPhone={!isParent}
        childName={childName}
        several={several}
        teller={{ id: teller.id, familyId: teller.family_id, language: teller.language }}
        canUseFile={isParent}
        calls={!teller.calls_off}
        // Only the grandparent's own phone answers for them.
        call={isParent ? null : callProps(me, people, me)}
      />
      {!isParent && told && told.length > 0 && (
        <section lang={lang} className="mt-14 border-t-2 border-line pt-6">
          <h2 className="text-2xl">{text.yours}</h2>
          <ul className="mt-2 divide-y-2 divide-line">
            {told.map((story) => (
              <li key={story.id} className="flex flex-wrap items-center justify-between gap-x-3 py-2">
                <span className="text-lg">
                  {day.format(new Date(story.created_at))}
                  {story.kind === "recipe" && <span className="block text-soft">{text.recipe.item}</span>}
                </span>
                {story.kind === "story" && story.status === "ready" && (
                  <ButtonLink href={`/tell/stories/${story.id}`} look="quiet">
                    {text.own.link}
                  </ButtonLink>
                )}
                <RemoveButton storyId={story.id} label={text.remove} sure={story.kind === "recipe" ? text.recipe.removeSure : text.removeSure} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {!isParent && (
        <div lang={lang} className="mt-10 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/book" look="plain" className="min-h-16 px-8 text-xl">
            {text.book.link}
          </ButtonLink>
          <ButtonLink href="/recipes/new" look="plain" className="min-h-16 px-8 text-xl">
            {text.recipe.link}
          </ButtonLink>
        </div>
      )}
    </Page>
  );
}
