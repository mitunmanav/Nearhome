import type { Metadata } from "next";
import Link from "next/link";

import { callAddress } from "@/features/call/call-props";
import { signOut } from "@/features/family/actions";
import { LinkButton } from "@/features/family/link-button";
import { linkMessage } from "@/features/family/names";
import { callName, requireRoleFrom } from "@/features/family/queries";
import { recipeLine, statusLine } from "@/features/story/status";
import { forParent } from "@/features/teaser/queries";
import { TeaserCard } from "@/features/teaser/teaser-card";
import { indiaZone } from "@/features/teaser/times";
import { findLanguage } from "@/lib/languages";
import { currentUser, serverClient } from "@/lib/supabase/server";
import type { Member, Story } from "@/lib/supabase/types";
import { clothAt, clothOf, Place, placeFor, type PlaceName } from "@/ui/art/places";
import { clothLook, type Cloth } from "@/ui/art/cloth";
import { Hoop } from "@/ui/art/hoop";
import { BookMark, GearMark } from "@/ui/art/marks";
import { Button, ButtonLink } from "@/ui/button";
import { Empty, Page } from "@/ui/layout";
import { SiteFooter } from "@/ui/site-footer";

export const metadata: Metadata = { title: "Family" };

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

/**
 * A parent's page. What waits for them comes first, as patches. The rest is a calm list, and the
 * people stand beside it from tablet width on.
 */
export default async function Home() {
  const { me, people, childName, several } = await requireRoleFrom("/demo", ["parent"]);
  const user = await currentUser();
  const guest = user?.isGuest === true;
  const db = await serverClient();
  const newest = (kind: Story["kind"]) =>
    db
      .from("stories")
      .select("id, title, status, error_code, approved_at, created_at, teller_id")
      .eq("family_id", me.family_id)
      .eq("kind", kind)
      .order("created_at", { ascending: false })
      .limit(50);
  const [{ data: stories }, { data: recipes }, { data: family }, { data: marked }, grownUps] = await Promise.all([
    newest("story"),
    newest("recipe"),
    db.from("families").select("name").eq("id", me.family_id).maybeSingle(),
    db.from("cards").select("story_id").eq("family_id", me.family_id).not("marked_at", "is", null),
    forParent(me.family_id),
  ]);

  const elders = people.filter((p) => p.role === "grandparent");
  // "For grown-ups": what a grandparent left for the parents, or a call they promised.
  const forYou = elders.flatMap((elder) => {
    const teaser = grownUps.teasers.find((t) => t.tellerId === elder.id) ?? null;
    const plan = grownUps.plans.find((p) => p.elderId === elder.id) ?? null;
    return teaser || (plan && !elder.calls_off) ? { elder, teaser, plan } : [];
  });
  const children = people.filter((p) => p.role === "child");
  const isMarked = (id: string) => marked?.some((card) => card.story_id === id) ?? false;
  const tellerName = (id: string) => callName(people.find((p) => p.id === id) ?? me);
  const waits = (story: Pick<Story, "id" | "status" | "approved_at">) => isMarked(story.id) || story.status === "failed" || (story.status === "ready" && !story.approved_at);
  const titleOf = (story: Pick<Story, "title" | "teller_id">) => story.title?.trim() || `A story from ${tellerName(story.teller_id)}`;
  const waiting = stories?.filter(waits) ?? [];
  const calm = stories?.filter((story) => !waits(story)) ?? [];

  return (
    <Page
      wide
      home="/home"
      aside={
        guest ? undefined : (
          <form action={signOut}>
            <Button type="submit" look="quiet">
              Sign out
            </Button>
          </form>
        )
      }
    >
      <div className="flex flex-col gap-x-10 gap-y-4 lg:flex-row lg:items-end lg:justify-between">
        <h1 className="text-[2.2rem] leading-[1.05] wrap-anywhere md:text-5xl xl:text-6xl">{family?.name ?? `${childName}'s family`}</h1>
        <div className="flex shrink-0 flex-wrap gap-2.5">
          <ButtonLink href="/book" look="plain" className="px-5">
            <BookMark />
            Family book
          </ButtonLink>
          <ButtonLink href="/home/family" look="plain" className="px-5">
            <GearMark />
            People and settings
          </ButtonLink>
        </div>
      </div>

      {forYou.length > 0 && (
        <div className={`mt-7 grid gap-4 md:mt-9 ${forYou.length > 1 ? "xl:grid-cols-2" : ""}`}>
          {forYou.map(({ elder, teaser, plan }) => (
            <TeaserCard
              key={elder.id}
              elder={{ id: elder.id, name: callName(elder), language: elder.language, phone: grownUps.phones.get(elder.id), callsOff: elder.calls_off }}
              teaser={teaser}
              times={grownUps.times.get(elder.id) ?? { parts: [], zone: indiaZone }}
              plan={plan && { id: plan.id, callAt: plan.callAt }}
              callHref={callAddress(elder.id)}
            />
          ))}
        </div>
      )}

      <div className="mt-7 grid items-start gap-x-6 gap-y-10 md:mt-9 md:grid-cols-[minmax(0,1fr)_17rem] lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-x-12">
        <div className="flex min-w-0 flex-col gap-9">
          {waiting.length > 0 && (
            <section>
              <h2 className="mb-3 text-2xl md:text-3xl">Waiting for you</h2>
              <ul className={`grid gap-3 lg:gap-4 ${waiting.length > 1 ? "xl:grid-cols-2" : ""}`}>
                {waiting.map((story) => {
                  const place = placeFor(story.id);
                  return (
                    <li key={story.id}>
                      <Link
                        href={`/home/stories/${story.id}`}
                        className={`stitched flex h-full items-center gap-4 rounded-3xl p-5 text-day no-underline transition-transform duration-150 ease-settle active:scale-[0.98] ${clothLook[clothOf(place)]}`}
                      >
                        <Hoop dark lamp={false} className="w-24 xl:w-28">
                          <Place name={place} />
                        </Hoop>
                        <span className="min-w-0">
                          <span className="block font-heading text-xl leading-tight font-bold wrap-anywhere">{titleOf(story)}</span>
                          <span className="mt-1 block text-sm text-day/90 wrap-anywhere">
                            {story.title ? `${tellerName(story.teller_id)}, ` : ""}
                            {day.format(new Date(story.created_at))}
                          </span>
                          <span className="mt-2.5 inline-block rounded-full bg-day px-3 py-1 text-sm font-semibold text-ink">{isMarked(story.id) ? "Look at a card" : statusLine(story)}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className={waiting.length > 0 && !calm.length ? "hidden" : ""}>
            <h2 className="mb-3 text-2xl md:text-3xl">Stories</h2>
            {stories?.length ? (
              <List>
                {calm.map((story) => (
                  <Item
                    key={story.id}
                    item={story}
                    place={placeFor(story.id)}
                    href={`/home/stories/${story.id}`}
                    title={titleOf(story)}
                    from={tellerName(story.teller_id)}
                    line={statusLine(story)}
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
              <h2 className="mb-3 text-2xl md:text-3xl">Recipes</h2>
              <List>
                {recipes.map((recipe) => (
                  <Item
                    key={recipe.id}
                    item={recipe}
                    place="kitchen"
                    href={`/home/recipes/${recipe.id}`}
                    title={recipe.title?.trim() || `A recipe from ${tellerName(recipe.teller_id)}`}
                    from={tellerName(recipe.teller_id)}
                    line={recipeLine(recipe)}
                  />
                ))}
              </List>
            </section>
          )}
        </div>

        {/* The people stand beside the stories, and under them on a phone. */}
        <div className="grid min-w-0 gap-4">
          {elders.map((elder, i) => (
            <Person key={elder.id} person={elder} cloth={clothAt(i)} note={`${elder.display_name}, tells stories in ${findLanguage(elder.language).english}`}>
              {/* For a phone that is in, a new link is among the settings, beside signing it out. */}
              {!elder.user_id && <LinkButton memberId={elder.id} label={`Send ${callName(elder)} a link`} message={linkMessage(elder, childName, several)} />}
              <ButtonLink href={`/tell?for=${elder.id}`} look="quiet" className="-ml-3 min-h-11">
                Record on this phone
              </ButtonLink>
              <ButtonLink href={`/recipes/new?for=${elder.id}`} look="quiet" className="-ml-3 min-h-11">
                Add a recipe on paper
              </ButtonLink>
              {!elder.calls_off && (
                <ButtonLink href={callAddress(elder.id)} look="quiet" className="-ml-3 min-h-11 justify-start text-left">
                  Call {callName(elder)}
                </ButtonLink>
              )}
            </Person>
          ))}

          {children.length > 0 && (
            <section className="rounded-3xl bg-sky p-5 lg:p-6">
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
      {guest && (
        <p className="mt-6 text-sm text-soft">
          This family opens only in this browser.{" "}
          <Link href="/home/family" className="font-semibold text-leaf underline underline-offset-4">
            Why
          </Link>
        </p>
      )}
      <SiteFooter />
    </Page>
  );
}

function List({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y-2 divide-line rounded-3xl bg-sheet px-4 md:px-5">{children}</ul>;
}

type ItemProps = { place: PlaceName; item: Pick<Story, "status" | "approved_at" | "created_at">; href: string; title: string; from: string; line: string };

function Item({ item, place, href, title, from, line }: ItemProps) {
  return (
    <li>
      {/* Where the row is narrow, the state stands under the title instead of squeezing it. */}
      <Link href={href} className="grid min-h-20 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 py-3 text-ink no-underline lg:grid-cols-[auto_minmax(0,1fr)_auto]">
        <span className="size-14 overflow-hidden rounded-full max-lg:row-span-2 max-lg:self-start *:size-full">
          <Place name={place} />
        </span>
        <span className="min-w-0 wrap-anywhere">
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm text-soft">
            {from}, {day.format(new Date(item.created_at))}
          </span>
        </span>
        <span className={`text-sm lg:text-right font-semibold ${item.approved_at ? "text-leaf" : item.status === "failed" ? "text-alarm" : "text-soft"}`}>{line}</span>
      </Link>
    </li>
  );
}

function Person({ person, cloth, note, children }: { person: Member; cloth: Cloth; note: string; children: React.ReactNode }) {
  const name = callName(person);
  return (
    <section className="rounded-3xl bg-sheet p-5 lg:p-6">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className={`grid size-12 shrink-0 place-items-center rounded-full font-heading text-2xl font-bold text-day ${clothLook[cloth]}`}>
          {[...name][0]}
        </span>
        <h2 className="min-w-0 self-center text-2xl wrap-anywhere">{name}</h2>
      </div>
      <p className="mt-2 mb-3 text-soft">
        {note}. {person.user_id ? "Their phone is in." : ""}
      </p>
      <div className="flex flex-col items-start gap-1">{children}</div>
    </section>
  );
}
