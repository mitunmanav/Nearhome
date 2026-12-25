import "server-only";

import { z } from "zod";

import { mayDescribe } from "@/features/aloud/consent";
import { callName, myFamily } from "@/features/family/queries";
import { bucket, recordingUrl } from "@/features/story/files";
import { serverClient, type Db } from "@/lib/supabase/server";

import type { BookStory, NewestDrawing } from "./book-story";

const oneHour = 3600;
/** A drawing counts as new on the grandparent's screen for a week. */
const newDays = 7;

/**
 * Private addresses for many files with one question. A file that isn't there is missing from the
 * answer. If nothing could be asked, the answer is null, and nobody should call a file missing.
 */
async function addresses(db: Db, paths: string[]) {
  if (!paths.length) return new Map<string, string>();
  const { data } = await db.storage.from(bucket).createSignedUrls(paths, oneHour);
  return data && new Map(data.flatMap(({ path, signedUrl }) => (path && signedUrl ? [[path, signedUrl] as const] : [])));
}

/** Children whose drawings a parent allows to be described. */
async function agreedChildren(db: Db, familyId: string) {
  const { data } = await db.from("consents").select("member_id").eq("family_id", familyId).eq("kind", "child_drawing").is("withdrawn_at", null);
  return (data ?? []).map((consent) => consent.member_id);
}

/** Every story in the child's room, newest first, with its drawings. The same for everyone in the family. */
export async function bookStories(language: string): Promise<BookStory[] | null> {
  const family = await myFamily();
  if (!family) return null;
  const db = await serverClient();
  const agreed = family.me.role === "grandparent" ? await agreedChildren(db, family.me.family_id) : [];
  const { data, error } = await db
    .from("stories")
    // Only the bedtime copy, for grown-ups too. The book must never give an ending away.
    .select("id, title, created_at, teller_id, kid_audio_path, drawings(id, file_path, width, height, saver_id)")
    .eq("family_id", family.me.family_id)
    .eq("kind", "story")
    .eq("status", "ready")
    .not("approved_at", "is", null)
    .order("created_at", { ascending: false })
    .order("created_at", { referencedTable: "drawings" })
    .limit(50);
  if (error) return null;

  const found = await addresses(db, data.flatMap((story) => [...(story.kid_audio_path ? [story.kid_audio_path] : []), ...story.drawings.map((d) => d.file_path)]));
  const day = new Intl.DateTimeFormat(language, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  return data.map((story) => {
    const teller = family.people.find((p) => p.id === story.teller_id);
    return {
      id: story.id,
      title: story.title,
      teller: teller ? callName(teller) : "",
      day: day.format(new Date(story.created_at)),
      voice: story.kid_audio_path ? { url: found?.get(story.kid_audio_path) ?? null } : null,
      drawings: story.drawings.map(({ id, file_path, width, height, saver_id }) => ({
        id,
        width,
        height,
        url: found?.get(file_path) ?? null,
        missing: found !== null && !found.has(file_path),
        // Only for their own stories, and in their own language.
        aloud: story.teller_id === family.me.id && mayDescribe(saver_id, family.people, agreed),
      })),
    };
  });
}

/** A new address for one file in the book. The rules decide again who may open it. */
export async function freshAddress(what: "voice" | "drawing", id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const db = await serverClient();
  if (what === "voice") {
    const { data } = await db.from("stories").select("kid_audio_path").eq("id", id).not("approved_at", "is", null).maybeSingle();
    return recordingUrl(db, data?.kid_audio_path ?? null);
  }
  const { data } = await db.from("drawings").select("file_path").eq("id", id).maybeSingle();
  return recordingUrl(db, data?.file_path ?? null);
}

/** The newest drawing for a story that this grandparent told, or nothing. */
export async function newestDrawing(): Promise<NewestDrawing | null> {
  const family = await myFamily();
  if (family?.me.role !== "grandparent") return null;
  const db = await serverClient();
  const { data, error } = await db
    .from("drawings")
    .select("id, file_path, width, height, stories!inner(teller_id, approved_at)")
    .eq("stories.teller_id", family.me.id)
    .not("stories.approved_at", "is", null)
    .gte("created_at", new Date(Date.now() - newDays * 86_400_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const url = await recordingUrl(db, data?.file_path ?? null);
  return data && url ? { id: data.id, width: data.width, height: data.height, url } : null;
}
