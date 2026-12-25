import type { Metadata } from "next";
import Link from "next/link";

import { callAddress, callProps } from "@/features/call/call-props";
import { CallWatch } from "@/features/call/incoming";
import { endingsOf } from "@/features/draw/endings";
import { WaitingDrawings } from "@/features/draw/waiting";
import { callName, requireRole } from "@/features/family/queries";
import { serverClient } from "@/lib/supabase/server";
import type { Story } from "@/lib/supabase/types";
import { ButtonLink } from "@/ui/button";
import { Empty, Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Story room" };

/** The child's room. A parent can open it on their own phone too. */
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

  return (
    <Page wide home="/open" aside={me.role === "parent" && <ButtonLink href="/home" look="quiet">Back to family</ButtonLink>}>
      {lines.map((line) => (
        <CallWatch key={line.elderId} call={line} />
      ))}
      <h1 className="mb-6 text-5xl wrap-anywhere lg:text-6xl">{childName}&apos;s stories</h1>
      <WaitingDrawings familyId={me.family_id} saverId={me.id} />
      {stories?.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {stories.map((story, i) => {
            const person = teller(story.teller_id);
            return (
              // The newest one is the big one.
              <li key={story.id} className={i === 0 ? "sm:col-span-2" : ""}>
                <Link
                  href={`/kid/stories/${story.id}`}
                  className={`flex h-full flex-col justify-end rounded-3xl p-6 no-underline transition-transform active:scale-[0.98] ${i === 0 ? "bg-night pt-20 text-day md:p-8 md:pt-32 short:pt-12" : "bg-sheet text-ink"}`}
                >
                  <span className={`block font-heading text-3xl leading-tight font-bold wrap-anywhere ${i === 0 ? "lg:text-5xl" : ""}`}>{story.title ?? "A new story"}</span>
                  <span className={`mt-1 block text-lg ${i === 0 ? "text-lamp" : "text-soft"}`}>{person ? callName(person) : "Family"} tells it</span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="No stories yet">
          <p>When {elders[0] ? callName(elders[0]) : "your grandparent"} tells one, it waits for you here.</p>
        </Empty>
      )}
      {recipes && recipes.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-3xl">Cook together</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
            {recipes.map((recipe) => {
              const person = teller(recipe.teller_id);
              return (
                <li key={recipe.id}>
                  <Link href={`/recipes/${recipe.id}`} className="block h-full rounded-3xl bg-sheet p-6 text-ink no-underline transition-transform active:scale-[0.98]">
                    <span className="block font-heading text-2xl leading-tight font-bold wrap-anywhere">{recipe.title ?? "A family recipe"}</span>
                    <span className="mt-1 block text-lg text-soft">{person ? callName(person) : "Our family"}&apos;s recipe</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <div className="mt-8 flex flex-wrap gap-3">
        {lines.map((line) => (
          <ButtonLink key={line.elderId} href={callAddress(line.elderId)} look="plain" className="min-h-16 px-8 text-xl">
            Call {line.name}
          </ButtonLink>
        ))}
        <ButtonLink href="/book" look="plain" className="min-h-16 px-8 text-xl">
          Family book
        </ButtonLink>
      </div>
    </Page>
  );
}
