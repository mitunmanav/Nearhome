import "server-only";

import { bucket, recordingUrl } from "@/features/story/files";
import { SarvamError } from "@/lib/sarvam/client";
import type { Db } from "@/lib/supabase/server";
import { reserveUsage } from "@/lib/usage";

import { soundPath } from "./address";
import type { AloudStore } from "./describe";

const alreadyThere = "23505";

/** Keeps words and sound of one drawing on Supabase, acting as the grandparent who tapped. */
export function aloudStore(db: Db, drawing: { id: string; family_id: string; file_path: string }): AloudStore {
  const files = db.storage.from(bucket);
  const path = soundPath(drawing.file_path);

  const words = async () => {
    const { data, error } = await db.from("drawing_words").select("text, language").eq("drawing_id", drawing.id).maybeSingle();
    if (error) throw error;
    return data;
  };

  return {
    words,
    voice: () => recordingUrl(db, path),
    async reserve() {
      // Checked first, so that a missing key uses up no tries.
      if (!process.env.SARVAM_API_KEY) throw new SarvamError("no_key");
      await reserveUsage(db, drawing.id, "drawing");
    },
    async allowed() {
      const { data, error } = await db.rpc("may_describe", { target_drawing: drawing.id });
      return !error && data === true;
    },
    async picture() {
      const { data, error } = await files.download(drawing.file_path);
      if (error) throw error;
      return { base64: Buffer.from(await data.arrayBuffer()).toString("base64"), type: drawing.file_path.endsWith(".webp") ? "image/webp" : "image/jpeg" };
    },
    async saveWords(text, language) {
      const { error } = await db.from("drawing_words").insert({ drawing_id: drawing.id, family_id: drawing.family_id, language, text });
      if (!error) return { text, language };
      // A second tap on another screen was faster. One text for one drawing.
      const kept = error.code === alreadyThere ? await words() : null;
      if (!kept) throw error;
      return kept;
    },
    async saveVoice(mp3) {
      const { error } = await files.upload(path, Buffer.from(mp3, "base64"), { contentType: "audio/mpeg", cacheControl: "31536000" });
      if (error && !/exists|duplicate/i.test(error.message)) throw error;
    },
  };
}
