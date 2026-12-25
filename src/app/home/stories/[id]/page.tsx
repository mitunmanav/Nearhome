import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { callName, requireRole } from "@/features/family/queries";
import type { CheckState } from "@/features/story/check";
import { recordingUrl } from "@/features/story/files";
import { RemoveButton } from "@/features/story/remove-button";
import { Review } from "@/features/story/review";
import { findLanguage } from "@/lib/languages";
import { serverClient } from "@/lib/supabase/server";
import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Story" };

export default async function StoryPage({ params }: PageProps<"/home/stories/[id]">) {
  const { people, childName } = await requireRole("parent");
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();

  const db = await serverClient();
  const [{ data: story }, { data: cards }, { data: words }, { data: transcript }, { data: check }] = await Promise.all([
    db
      .from("stories")
      .select("id, family_id, status, error_code, approved_at, title, language, duration_seconds, stop_at_seconds, audio_path, teller_id")
      .eq("id", id)
      .eq("kind", "story")
      .maybeSingle(),
    db.from("cards").select("id, position, text_original, text_english, end_seconds, marked_at").eq("story_id", id).order("position"),
    db.from("words").select("id, position, word, romanised, meaning").eq("story_id", id).order("position"),
    db.from("story_transcripts").select("text").eq("story_id", id).maybeSingle(),
    db.from("story_checks").select("stop_at_seconds, ending_told, may_not_suit").eq("story_id", id).maybeSingle(),
  ]);
  if (!story) notFound();

  // A guess counts only for the stop point it was made for.
  const checked: CheckState =
    check && check.stop_at_seconds === story.stop_at_seconds
      ? { is: "done", guess: { endingTold: check.ending_told, mayNotSuit: check.may_not_suit } }
      : { is: transcript && findLanguage(story.language).thinks ? "needed" : "impossible" };
  const teller = people.find((p) => p.id === story.teller_id);
  return (
    <Page wide home="/home" aside={<ButtonLink href="/home" look="quiet">All stories</ButtonLink>}>
      <Review
        story={story}
        cards={cards ?? []}
        words={words ?? []}
        transcript={transcript?.text ?? null}
        url={await recordingUrl(db, story.audio_path)}
        childName={childName}
        check={checked}
        tellerName={teller ? callName(teller) : "your family"}
      />
      <div className="mt-10 border-t-2 border-line pt-4">
        <RemoveButton
          storyId={story.id}
          label="Remove this story"
          sure="Remove this story, its recording and its drawings for everyone? It can't be brought back."
          goTo="/home"
        />
      </div>
    </Page>
  );
}
