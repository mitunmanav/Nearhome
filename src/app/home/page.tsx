import type { Metadata } from "next";
import Link from "next/link";

import { callAddress } from "@/features/call/call-props";
import { signOut } from "@/features/family/actions";
import { LinkButton } from "@/features/family/link-button";
import { linkMessage } from "@/features/family/names";
import { callName, requireRole } from "@/features/family/queries";
import { recipeLine, statusLine } from "@/features/story/status";
import { findLanguage } from "@/lib/languages";
import { serverClient } from "@/lib/supabase/server";
import type { Member, Story } from "@/lib/supabase/types";
import { Button, ButtonLink } from "@/ui/button";
import { Empty, Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Family" };

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export default async function Home() {
  const { me, people, childName, several } = await requireRole("parent");
  const db = await serverClient();
  const newest = (kind: Story["kind"]) =>
    db
      .from("stories")
      .select("id, title, status, error_code, approved_at, created_at, teller_id")
      .eq("family_id", me.family_id)
      .eq("kind", kind)
      .order("created_at", { ascending: false })
      .limit(50);
  const [{ data: stories }, { data: recipes }, { data: family }, { data: marked }] = await Promise.all([
    newest("story"),
    newest("recipe"),
    db.from("families").select("name").eq("id", me.family_id).maybeSingle(),
    db.from("cards").select("story_id").eq("family_id", me.family_id).not("marked_at", "is", null),
  ]);

  const elders = people.filter((p) => p.role === "grandparent");
  const children = people.filter((p) => p.role === "child");
  const isMarked = (id: string) => marked?.some((card) => card.story_id === id) ?? false;
  const tellerName = (id: string) => callName(people.find((p) => p.id === id) ?? me);

  return (
    <Page
      wide
      home="/home"
      aside={
        <form action={signOut}>
          <Button type="submit" look="quiet">
            Sign out
          </Button>
        </form>
      }
    >
      <h1 className="text-4xl wrap-anywhere">{family?.name ?? `${childName}'s family`}</h1>
      <ButtonLink href="/home/family" look="quiet" className="-ml-6 self-start">
        People and settings
      </ButtonLink>

      <div className="mt-8 grid items-start gap-x-14 gap-y-10 md:grid-cols-[minmax(0,1fr)_17rem] lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-10">
          <section>
            <div className="mb-3 flex items-center justify-between gap-4">
              <h2 className="text-2xl">Stories</h2>
              <ButtonLink href="/book" look="quiet" className="-mr-5 md:-mr-6">
                Family book
              </ButtonLink>
            </div>
            {stories?.length ? (
              <List>
                {stories.map((story) => (
                  <Item
                    key={story.id}
                    item={story}
                    href={`/home/stories/${story.id}`}
                    title={story.title ?? `A story from ${tellerName(story.teller_id)}`}
                    from={tellerName(story.teller_id)}
                    line={isMarked(story.id) ? "Look at a card" : statusLine(story)}
                  />
                ))}
              </List>
            ) : (
              <Empty title="No stories yet">
                <p>
                  Send {elders[0] ? callName(elders[0]) : "a grandparent"} their link. The first story shows up here, and you hear it before {childName} {several ? "do" : "does"}.
                </p>
              </Empty>
            )}
          </section>

          {recipes && recipes.length > 0 && (
            <section>
              <h2 className="mb-3 text-2xl">Recipes</h2>
              <List>
                {recipes.map((recipe) => (
                  <Item
                    key={recipe.id}
                    item={recipe}
                    href={`/home/recipes/${recipe.id}`}
                    title={recipe.title ?? `A recipe from ${tellerName(recipe.teller_id)}`}
                    from={tellerName(recipe.teller_id)}
                    line={recipeLine(recipe)}
                  />
                ))}
              </List>
            </section>
          )}
        </div>

        {/* The people stand beside the stories, and under them on a phone. */}
        <div className="flex min-w-0 flex-col gap-10 *:border-t-2 *:border-line *:pt-6 md:pt-2 md:*:first:border-t-0 md:*:first:pt-0">
          {elders.map((elder) => (
            <Person key={elder.id} person={elder} note={`${elder.display_name}, tells stories in ${findLanguage(elder.language).english}`}>
              {/* For a phone that is in, a new link is among the settings, beside signing it out. */}
              {!elder.user_id && <LinkButton memberId={elder.id} label={`Send ${callName(elder)} a link`} message={linkMessage(elder, childName, several)} />}
              <ButtonLink href={`/tell?for=${elder.id}`} look="quiet" className="-ml-6">
                Record on this phone
              </ButtonLink>
              <ButtonLink href={`/recipes/new?for=${elder.id}`} look="quiet" className="-ml-6">
                Add a recipe on paper
              </ButtonLink>
              {!elder.calls_off && (
                <ButtonLink href={callAddress(elder.id)} look="quiet" className="-ml-6 justify-start text-left">
                  Call {callName(elder)}
                </ButtonLink>
              )}
            </Person>
          ))}

          {children.length > 0 && (
            <section>
              <h2 className="text-2xl wrap-anywhere">{childName}</h2>
              <p className="mt-0.5 mb-4 text-soft">{several ? "They hear" : "Hears"} only the stories you approve.</p>
              <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
                <ButtonLink href="/kid" look="plain">
                  Open the story room
                </ButtonLink>
                {children.map((child) => !child.user_id && <LinkButton key={child.id} memberId={child.id} label={several ? `Another phone for ${child.display_name}` : "Use another phone or tablet"} message={linkMessage(child, childName, several)} />)}
              </div>
            </section>
          )}
        </div>
      </div>
    </Page>
  );
}

function List({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y-2 divide-line rounded-3xl bg-sheet px-5">{children}</ul>;
}

type ItemProps = { item: Pick<Story, "status" | "approved_at" | "created_at">; href: string; title: string; from: string; line: string };

function Item({ item, href, title, from, line }: ItemProps) {
  return (
    <li>
      <Link href={href} className="flex min-h-18 items-center justify-between gap-4 py-3 text-ink no-underline">
        <span className="min-w-0 wrap-anywhere">
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm text-soft">
            {from}, {day.format(new Date(item.created_at))}
          </span>
        </span>
        <span className={`shrink-0 text-right text-sm font-semibold ${item.approved_at ? "text-leaf" : item.status === "failed" ? "text-alarm" : "text-soft"}`}>{line}</span>
      </Link>
    </li>
  );
}

function Person({ person, note, children }: { person: Member; note: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-2xl wrap-anywhere">{callName(person)}</h2>
      <p className="mt-0.5 mb-4 text-soft">
        {note}. {person.user_id ? "Their phone is in." : ""}
      </p>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">{children}</div>
    </section>
  );
}
