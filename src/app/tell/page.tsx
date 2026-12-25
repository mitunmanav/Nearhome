import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { waitingQuestions } from "@/features/ask/queries";
import { TellRoom } from "@/features/ask/tell-room";
import { newestDrawing } from "@/features/book/queries";
import { callProps } from "@/features/call/call-props";
import { childrenFor, joinNames } from "@/features/family/names";
import { requireRole } from "@/features/family/queries";
import { elderText } from "@/features/story/elder-text";
import { RemoveButton } from "@/features/story/remove-button";
import { GoodTimes } from "@/features/teaser/good-times";
import { PlanLine } from "@/features/teaser/plan-line";
import { forElder } from "@/features/teaser/queries";
import { serverClient } from "@/lib/supabase/server";
import { clothLook, type Cloth } from "@/ui/art/cloth";
import { Hoop } from "@/ui/art/hoop";
import { Place, placeFor } from "@/ui/art/places";
import { BookPicture } from "@/ui/art/scenes";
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
  // "For grown-ups" is between the grandparent and the parents, on the grandparent's own phone.
  const grownUps = !isParent && !teller.calls_off;
  const [questions, drawing, { data: told }, mine] = await Promise.all([
    waitingQuestions(teller.id),
    isParent ? null : newestDrawing().catch(() => null),
    db
      .from("stories")
      .select("id, kind, status, created_at")
      .eq("teller_id", teller.id)
      .neq("status", "uploading")
      .order("created_at", { ascending: false })
      .limit(20),
    grownUps ? forElder(teller.id) : null,
  ]);

  const { text, lang } = elderText(teller.language);
  const day = new Intl.DateTimeFormat(teller.language, { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });
  const parents = people.filter((p) => p.role === "parent");
  const parentName = joinNames(parents.map((p) => p.display_name), lang);
  const nameOf = (id: string) => parents.find((p) => p.id === id)?.display_name ?? parentName;

  return (
    <Page wide home="/open" aside={isParent && <ButtonLink href="/home" look="quiet">Back to family</ButtonLink>}>
      {mine && <PlanLine language={teller.language} plans={mine.plans.map((plan) => ({ id: plan.id, callAt: plan.callAt, caller: nameOf(plan.callerId) }))} />}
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
      {!isParent && (
        <div lang={lang} className={`mt-10 grid gap-3 sm:grid-cols-2 md:mt-14 md:gap-4 ${grownUps && parents.length > 0 ? "xl:grid-cols-3" : ""}`}>
          <Way href="/book" label={text.book.link} cloth="jamun" picture={<BookPicture />} />
          <Way href="/recipes/new" label={text.recipe.link} cloth="peacock" picture={<Place name="kitchen" />} />
          {grownUps && parents.length > 0 && <Way href="/tell/teaser" label={text.teaser.link(parentName)} cloth="kokum" picture={<Place name="roofs" />} />}
        </div>
      )}
      {mine && (
        <div className="mt-6 md:mt-8">
          <GoodTimes memberId={teller.id} language={teller.language} parts={mine.times?.parts ?? []} />
        </div>
      )}
      {!isParent && told && told.length > 0 && (
        <section lang={lang} className="mt-10">
          <h2 className="text-2xl md:text-3xl">{text.yours}</h2>
          <ul className="mt-3 grid gap-3 md:grid-cols-2 lg:gap-4 xl:grid-cols-3">
            {told.map((story) => (
              <li key={story.id} className="flex min-w-0 flex-wrap items-center gap-x-3 rounded-3xl bg-sheet px-4 py-3">
                <span className="size-14 overflow-hidden rounded-full *:size-full">
                  <Place name={story.kind === "recipe" ? "kitchen" : placeFor(story.id)} />
                </span>
                <span className="min-w-0 flex-1 text-lg font-semibold">
                  {day.format(new Date(story.created_at))}
                  {story.kind === "recipe" && <span className="block font-normal text-soft">{text.recipe.item}</span>}
                </span>
                <span className="flex w-full flex-wrap items-center justify-end gap-x-3">
                {story.kind === "story" && story.status === "ready" && (
                  <ButtonLink href={`/tell/stories/${story.id}`} look="quiet" className="mr-auto -ml-1 text-left">
                    {text.own.link}
                  </ButtonLink>
                )}
                <RemoveButton storyId={story.id} label={text.remove} sure={story.kind === "recipe" ? text.recipe.removeSure : text.removeSure} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}

/** A large patch that leads somewhere, with a picture for whoever doesn't like to read. */
function Way({ href, label, cloth, picture }: { href: string; label: string; cloth: Cloth; picture: ReactNode }) {
  return (
    <Link href={href} className={`stitched flex items-center gap-4 rounded-3xl p-4 text-xl leading-snug font-semibold text-day no-underline transition-transform duration-150 ease-settle active:scale-[0.98] md:gap-6 md:p-6 md:text-2xl ${clothLook[cloth]}`}>
      <Hoop dark lamp={false} className="w-20 md:w-28">
        {picture}
      </Hoop>
      <span className="min-w-0 wrap-anywhere">{label}</span>
    </Link>
  );
}
