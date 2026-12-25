import "server-only";

import type { Db } from "@/lib/supabase/server";
import type { Database, Json, Story } from "@/lib/supabase/types";
import { bucket } from "./files";
import { LimitReached, type StoryStore } from "./pipeline";



/** Pipeline storage on Supabase, acting as the person whose phone started the work. */
export function supabaseStore(db: Db, storyId: string): StoryStore {
  const update = async (change: Partial<Database["public"]["Tables"]["stories"]["Update"]>) => {
    const { error } = await db.from("stories").update(change).eq("id", storyId);
    if (error) throw error;
  };

  return {
    async claim() {
      const { data, error } = await db.rpc("claim_story", { target_story: storyId, for_seconds: 290 });
      if (error) throw error;
      return data[0] ?? null;
    },
    release: () => update({ busy_until: null }),
    async names(story: Story) {
      const { data } = await db.from("members").select("display_name, called_as").eq("family_id", story.family_id);
      return [...new Set((data ?? []).flatMap((m) => [m.display_name, m.called_as ?? ""]).filter(Boolean))];
    },
    async readAudio(story) {
      const { data, error } = await db.storage.from(bucket).download(story.audio_path);
      if (error) throw error;
      return data;
    },
    async reserve(story, costPaise) {
      const { error } = await db.rpc("reserve_usage", {
        target_family: story.family_id,
        target_item: story.id,
        product: "story",
        units: story.duration_seconds ?? 0,
        cost_paise: costPaise,
      });
      if (error?.message === "limit_family" || error?.message === "limit_app") throw new LimitReached(error.message);
      if (error) throw error;
    },
    saveJob: (jobId) => update({ speech_job_id: jobId, status: "transcribing", error_code: null }),
    saveTranscript: (transcript) =>
      update({ transcript: transcript.text, transcript_words: transcript.words as unknown as Json, status: "transcribed" }),
    async saveCards({ title, stopAt, cards, words }) {
      const { error } = await db.rpc("save_story_cards", {
        target_story: storyId,
        story_title: title,
        stop_at: stopAt,
        card_rows: cards as unknown as Json,
        word_rows: words as unknown as Json,
      });
      if (error) throw error;
    },
    fail: (code) => update({ status: "failed", error_code: code, busy_until: null }),
    async wait(code) {
      const { error } = await db.from("stories").update({ error_code: code, busy_until: null }).eq("id", storyId).neq("status", "ready");
      if (error) throw error;
    },
  };
}
