import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { requireRole } from "@/features/family/queries";
import { elderText } from "@/features/story/elder-text";
import { recordingUrl } from "@/features/story/files";
import { OwnCards } from "@/features/story/own-cards";
import { serverClient } from "@/lib/supabase/server";
import { Hoop } from "@/ui/art/hoop";
import { Place, placeFor } from "@/ui/art/places";
import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Your story" };

/** What the computer wrote of a story, for the grandparent who told it. Nobody else's stories open here. */
export default async function OwnStory({ params }: PageProps<"/tell/stories/[id]">) {
  const { me } = await requireRole("grandparent");
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();

  const db = await serverClient();
  const [{ data: story }, { data: cards }] = await Promise.all([
    db.from("stories").select("language, audio_path").eq("id", id).eq("kind", "story").eq("teller_id", me.id).maybeSingle(),
    db.from("cards").select("id, text_original, start_seconds, end_seconds, marked_at").eq("story_id", id).order("position"),
  ]);
  if (!story) notFound();

  const { text, lang } = elderText(me.language);
  return (
    <Page wide home="/open" aside={<ButtonLink href="/tell" look="quiet" lang={lang}>{text.call.back}</ButtonLink>}>
      <div lang={lang}>
        <div className="flex items-center gap-10">
          <div className="min-w-0 flex-1">
            <h1 className="text-[2.2rem] wrap-anywhere md:text-5xl short:text-3xl">{text.own.title}</h1>
            <p className="mt-3 max-w-[60ch] text-xl">{text.own.how}</p>
          </div>
          <Hoop className="hidden w-52 md:block lg:w-64">
            <Place name={placeFor(id)} />
          </Hoop>
        </div>
        <OwnCards cards={cards ?? []} storyLanguage={story.language} language={me.language} url={await recordingUrl(db, story.audio_path)} />
      </div>
    </Page>
  );
}
