import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { joinNames } from "@/features/family/names";
import { requireRoleFrom } from "@/features/family/queries";
import { elderText } from "@/features/story/elder-text";
import { sentBy } from "@/features/teaser/queries";
import { RecordTeaser } from "@/features/teaser/record-teaser";
import { RemoveTeaser } from "@/features/teaser/remove-teaser";
import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Something for the family" };

/** "For grown-ups": the grandparent records a few seconds for their own son or daughter. */
export default async function TeaserPage() {
  const { me, people } = await requireRoleFrom("/demo/grown-ups", ["grandparent"], "/demo/grown-ups");
  const parents = people.filter((p) => p.role === "parent");
  if (me.calls_off || !parents.length) redirect("/tell");

  const { text, lang } = elderText(me.language);
  const t = text.teaser;
  const parentName = joinNames(parents.map((p) => p.display_name), lang);
  const sent = await sentBy(me.id);
  const day = new Intl.DateTimeFormat(me.language, { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

  return (
    <Page
      wide
      home="/open"
      aside={
        <ButtonLink href="/tell" look="quiet" lang={lang}>
          {t.back}
        </ButtonLink>
      }
    >
      <RecordTeaser teller={{ id: me.id, familyId: me.family_id, language: me.language }} parentName={parentName} />
      {sent.length > 0 && (
        <section lang={lang} className="mt-10 md:mt-14">
          <h2 className="text-2xl md:text-3xl">{t.yours}</h2>
          <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {sent.map((teaser) => (
              <li key={teaser.id} className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-3xl bg-sheet px-5 py-4">
                <span className="min-w-0">
                  <span className="block text-lg font-semibold">{day.format(new Date(teaser.sent_at))}</span>
                  <span className={`block ${teaser.heard_at ? "font-semibold text-leaf" : "text-soft"}`}>{teaser.heard_at ? t.heard(parentName) : t.notHeard}</span>
                </span>
                <RemoveTeaser teaserId={teaser.id} label={t.remove} sure={t.removeSure} failed={text.notNoted} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  );
}
