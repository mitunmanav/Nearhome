import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";

import { askFor } from "@/features/ask/ask-for";
import { drawAddress } from "@/features/draw/address";
import { callName, requireRole } from "@/features/family/queries";
import { Deck } from "@/features/kid/deck";
import { recordingUrl } from "@/features/story/files";
import { endsInTime } from "@/features/story/shape";
import { serverClient } from "@/lib/supabase/server";
import { clothOf, Place, placeFor } from "@/ui/art/places";
import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Story" };

export default async function KidStoryPage({ params }: PageProps<"/kid/stories/[id]">) {
  const { people } = await requireRole("child", "parent");
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();

  const db = await serverClient();
  const [{ data: story }, { data: cards }, { data: words }] = await Promise.all([
    // Only the bedtime copy. The full recording holds the ending.
    db
      .from("stories")
      .select("title, language, stop_at_seconds, kid_audio_path, teller_id")
      .eq("id", id)
      .eq("kind", "story")
      .not("approved_at", "is", null)
      .maybeSingle(),
    db.from("cards").select("position, text_original, text_english, start_seconds, end_seconds").eq("story_id", id).order("position"),
    db.from("words").select("position, word, romanised, meaning, start_seconds, end_seconds").eq("story_id", id).order("position"),
  ]);
  if (!story) notFound();

  const stopAt = story.stop_at_seconds ?? 0;
  const teller = people.find((p) => p.id === story.teller_id);
  const place = placeFor(id);
  const [url, ask] = await Promise.all([recordingUrl(db, story.kid_audio_path), askFor(id, teller)]);
  return (
    <Page wide home="/open" aside={<ButtonLink href="/kid" look="quiet">All stories</ButtonLink>}>
      <Deck
        url={url}
        cloth={clothOf(place)}
        pictures={[<Place key={place} name={place} />]}
        ask={ask}
        draw={drawAddress(id)}
        bedtime={story.kid_audio_path ? `/kid/stories/${id}/bedtime` : undefined}
        story={{
          title: story.title?.trim() || "A new story",
          teller: teller ? callName(teller) : "Your family",
          language: story.language,
          stopAt,
          // A parent can move the stopping place earlier after the cards were made. The
          // database hides later cards from the child. This hides them from a parent looking in.
          cards: (cards ?? []).flatMap((card) => {
            const { start_seconds, end_seconds } = card;
            return start_seconds !== null && end_seconds !== null && endsInTime(end_seconds, stopAt) ? { ...card, start_seconds, end_seconds } : [];
          }),
          words: (words ?? []).filter((word) => endsInTime(word.end_seconds ?? word.start_seconds ?? 0, stopAt)),
        }}
      />
    </Page>
  );
}
