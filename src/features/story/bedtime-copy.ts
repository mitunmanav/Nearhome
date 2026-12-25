import { browserClient } from "@/lib/supabase/client";
import { bucket } from "./files";
import { wavRate, wavUpTo } from "./wav";

/**
 * Makes the child's copy on the parent's phone: only the part before the stop
 * point, in a new file. Returns its path. Nothing uses the file until the
 * story points at it, so stopping halfway changes nothing.
 */
export async function sendBedtimeCopy(story: { id: string; family_id: string }, url: string, stopAt: number): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("recording not found");
  // This kind of context never plays aloud. It unpacks the sound at the size we save.
  const sound = await new OfflineAudioContext(1, 1, wavRate).decodeAudioData(await response.arrayBuffer());
  const channels = Array.from({ length: sound.numberOfChannels }, (_, i) => sound.getChannelData(i));
  const file = new Blob([wavUpTo(channels, sound.sampleRate, stopAt)], { type: "audio/wav" });

  const path = `${story.family_id}/stories/${story.id}/bedtime-${crypto.randomUUID()}.wav`;
  const { error } = await browserClient().storage.from(bucket).upload(path, file, { contentType: "audio/wav" });
  if (error) throw error;
  return path;
}
