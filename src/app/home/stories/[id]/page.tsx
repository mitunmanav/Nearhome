import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { callName, requireRole } from "@/features/family/queries";
import { recordingUrl } from "@/features/story/files";
import { RemoveButton } from "@/features/story/remove-button";
import { Review } from "@/features/story/review";
import { serverClient } from "@/lib/supabase/server";
import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Story" };

export default async function StoryPage({ params }: PageProps<"/home/stories/[id]">) {
  const { people, child } = await requireRole("parent");
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();

  const db = await serverClient();
  const [{ data: story }, { data: cards }, { data: words }, { data: transcript }] = await Promise.all([
    db
      .from("stories")
      .select("id, family_id, status, error_code, approved_at, title, language, duration_seconds, stop_at_seconds, audio_path, teller_id")
      .eq("id", id)
      .maybeSingle(),
    db.from("cards").select("position, text_original, text_english").eq("story_id", id).order("position"),
    db.from("words").select("position, word, romanised, meaning").eq("story_id", id).order("position"),
    db.from("story_transcripts").select("text").eq("story_id", id).maybeSingle(),
  ]);
  if (!story) notFound();

  const teller = people.find((p) => p.id === story.teller_id);
  return (
    <Page home="/home" aside={<ButtonLink href="/home" look="quiet">All stories</ButtonLink>}>
      <Review
        story={story}
        cards={cards ?? []}
        words={words ?? []}
        transcript={transcript?.text ?? null}
        url={await recordingUrl(db, story.audio_path)}
        childName={child?.display_name ?? "your child"}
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
