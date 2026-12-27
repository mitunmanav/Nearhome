import type { Metadata } from "next";
import Link from "next/link";

import { Ask } from "@/features/ask/ask";
import { askFor } from "@/features/ask/ask-for";
import { callAddress, callProps } from "@/features/call/call-props";
import { PhoneMark } from "@/features/call/call-screen";
import { CallWatch } from "@/features/call/incoming";
import { drawAddress } from "@/features/draw/address";
import { endingsOf } from "@/features/draw/endings";
import { WaitingDrawings } from "@/features/draw/waiting";
import { callName, requireRole } from "@/features/family/queries";
import { serverClient } from "@/lib/supabase/server";
import type { Story } from "@/lib/supabase/types";
import { clothLook } from "@/ui/art/cloth";
import { Hoop } from "@/ui/art/hoop";
import { BookMark } from "@/ui/art/marks";
import { clothOf, Place, placeFor } from "@/ui/art/places";
import { ButtonLink } from "@/ui/button";
import { Empty, Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Story room" };

/**
 * The child's room. A parent can open it on their own phone too. The stories are patches of one
 * quilt: a cover and slim rows on a phone, two columns on a tablet, four on a laptop.
 */
export default async function KidRoom() {
  const { me, people, childName } = await requireRole("child", "parent");
  const db = await serverClient();
  const approved = (kind: Story["kind"]) =>
    db
      .from("stories")
      .select("id, title, teller_id, kind")
      .eq("family_id", me.family_id)
      .eq("kind", kind)
      .not("approved_at", "is", null)
      .order("approved_at", { ascending: false })
      .limit(50);
  const [{ data: stories }, { data: recipes }] = await Promise.all([approved("story"), approved("recipe")]);

  const elders = people.filter((p) => p.role === "grandparent");
  const lines = elders.flatMap((elder) => {
    const line = callProps(me, people, elder);
    return line ? { ...line, endings: endingsOf(stories ?? [], elder.id) } : [];
  });
  const teller = (id: string) => elders.find((p) => p.id === id);

  // The newest story's next step, from what is saved: ask, then draw, then the book. A call is
  // not saved for a story, so it is no step here.
  const newest = stories?.[0];
  const newestTeller = newest && teller(newest.teller_id);
  const [ask, drawn] = newest
    ? await Promise.all([
        askFor(newest.id, newestTeller),
        db
          .from("drawings")
          .select("id")
          .eq("story_id", newest.id)
          .limit(1)
          .then(({ data }) => Boolean(data?.length)),
      ])
    : [null, false];
  const next = !newest ? null : drawn ? (
    <ButtonLink href="/book" className="min-h-14 self-start text-lg">
      See it in the family book
    </ButtonLink>
  ) : ask?.asked === "no" && newestTeller ? (
    // The room has its own call buttons, so this one would be a second "Call".
    <Ask {...ask} teller={callName(newestTeller)} withCall={false} />
  ) : (
    <ButtonLink href={drawAddress(newest.id)} className="min-h-14 self-start text-lg">
      Draw the ending
    </ButtonLink>
  );

  return (
    <Page wide home="/open" aside={me.role === "parent" && <ButtonLink href="/home" look="quiet">Back to family</ButtonLink>}>
      {lines.map((line) => (
        <CallWatch key={line.elderId} call={line} />
      ))}
      <h1 className="mb-5 text-[clamp(2.4rem,11vw,3rem)] leading-[1.03] wrap-anywhere md:text-6xl lg:text-7xl short:text-4xl">{childName}&apos;s stories</h1>
      <WaitingDrawings familyId={me.family_id} saverId={me.id} />
      {/* After the stories on a phone, where the thumb is. Above them on a larger screen. */}
      <div className="order-last mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap md:order-none md:mt-0 md:mb-7">
        {lines.map((line) => (
          <ButtonLink key={line.elderId} href={callAddress(line.elderId)} look="plain" className="min-h-14 py-2 text-lg wrap-anywhere">
            <PhoneMark size="size-6" />
            Call {line.name}
          </ButtonLink>
        ))}
        <ButtonLink href="/book" look="plain" className="min-h-14 text-lg">
          <BookMark />
          Family book
        </ButtonLink>
      </div>
      {stories?.length ? (
        <ul className="grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-flow-dense lg:grid-cols-4 lg:gap-5">
          {stories.map((story, i) => {
            const person = teller(story.teller_id);
            const place = placeFor(story.id);
            const first = i === 0;
            const link = (
              <Link
                href={`/kid/stories/${story.id}`}
                className={`flex rounded-3xl text-day no-underline transition-transform duration-150 ease-settle active:scale-[0.98] ${
                  first
                    ? "flex-1 flex-col justify-between gap-5 md:flex-row-reverse md:items-center md:gap-8 lg:flex-col lg:items-start lg:justify-between short:flex-row-reverse short:items-center"
                    : `stitched h-full items-center gap-4 p-4 lg:flex-col lg:items-start lg:justify-between lg:gap-5 lg:p-6 ${clothLook[clothOf(place)]}`
                }`}
              >
                <Hoop dark lamp={false} className={first ? "w-[min(62vw,16rem)] self-center md:w-64 lg:w-[min(80%,21rem)] short:w-44" : "w-24 lg:w-32"}>
                  <Place name={place} />
                </Hoop>
                <span className="min-w-0">
                  <span className={`block font-heading leading-tight font-bold wrap-anywhere ${first ? "text-3xl md:text-5xl" : "text-xl md:text-2xl"}`}>{story.title?.trim() || "A new story"}</span>
                  <span className={`mt-1 block text-day/90 ${first ? "text-lg" : "leading-snug"}`}>{person ? callName(person) : "Family"} tells it</span>
                </span>
              </Link>
            );
            // The newest one is the big one. Its next step is on its cloth, so the room reads as one thread.
            return first ? (
              <li
                key={story.id}
                className={`stitched flex flex-col gap-6 rounded-3xl p-6 pt-7 text-day md:col-span-2 md:p-9 lg:row-span-2 [&_:focus-visible]:outline-day ${clothLook[clothOf(place)]}`}
              >
                {link}
                {next}
              </li>
            ) : (
              <li key={story.id}>{link}</li>
            );
          })}
        </ul>
      ) : (
        <Empty title="No stories yet">
          <p>When {elders[0] ? callName(elders[0]) : "your grandparent"} tells one, it waits for you here.</p>
        </Empty>
      )}
      {recipes && recipes.length > 0 && (
        <section className="mt-9">
          <h2 className="mb-4 text-3xl md:text-4xl">Cook together</h2>
          <ul className="grid gap-3 md:grid-cols-2 md:gap-4 lg:grid-cols-4 lg:gap-5">
            {recipes.map((recipe) => {
              const person = teller(recipe.teller_id);
              return (
                <li key={recipe.id}>
                  <Link
                    href={`/recipes/${recipe.id}`}
                    className={`stitched flex h-full items-center gap-4 rounded-3xl p-4 text-day no-underline transition-transform duration-150 ease-settle active:scale-[0.98] lg:flex-col lg:items-start lg:justify-between lg:gap-5 lg:p-6 ${clothLook.peacock}`}
                  >
                    <Hoop dark lamp={false} className="w-24 lg:w-32">
                      <Place name="kitchen" />
                    </Hoop>
                    <span className="min-w-0">
                      <span className="block font-heading text-xl leading-tight font-bold wrap-anywhere md:text-2xl">{recipe.title?.trim() || "A family recipe"}</span>
                      <span className="mt-1 block leading-snug text-day/90">{person ? callName(person) : "Our family"}&apos;s recipe</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

    </Page>
  );
}
