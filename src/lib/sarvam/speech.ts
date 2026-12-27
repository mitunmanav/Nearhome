import { z } from "zod";

import { SarvamError, type SarvamRequest } from "./client";

/** Saaras: recordings to text, with a time for every word. Long ones as a batch job, up to 30 seconds in one call. */

const files = z.record(z.string(), z.object({ file_url: z.string() }));
const started = z.object({ job_id: z.string() });
const status = z.object({
  job_state: z.string(),
  job_details: z
    .array(z.object({ state: z.string().nullish(), outputs: z.array(z.object({ file_name: z.string() })).nullish() }))
    .nullish(),
});
const transcript = z.object({
  transcript: z.string(),
  language_code: z.string().nullish(),
  words: z.array(z.object({ text: z.string(), start: z.number().nullish(), end: z.number().nullish() })).nullish(),
});

export type SpokenWord = { text: string; start: number | null; end: number | null };
export type Transcript = { text: string; words: SpokenWord[] };
export type SpeechJob = { state: "running" } | { state: "failed" } | { state: "done"; transcript: Transcript };

const toTranscript = (heard: z.infer<typeof transcript>): Transcript => ({
  text: heard.transcript,
  words: (heard.words ?? []).map((w) => ({ text: w.text, start: w.start ?? null, end: w.end ?? null })),
});

/**
 * A recording of at most 30 seconds, answered at once. Sarvam refuses a longer one.
 * Asks once only, because an answer that came too late may still cost money.
 */
export async function hearShort(request: SarvamRequest, audio: { data: Blob; fileName: string; language: string }): Promise<Transcript> {
  const form = new FormData();
  form.set("file", audio.data, audio.fileName);
  form.set("model", "saaras:v4");
  form.set("mode", "transcribe");
  form.set("language_code", audio.language);
  form.set("timestamp_granularity", "word");
  return toTranscript(await request("/speech-to-text", transcript, { body: form, timeoutMs: 30_000, tries: 1 }));
}

export async function startSpeechJob(
  request: SarvamRequest,
  audio: { data: Blob; fileName: string; type: string; language: string; names: string[] },
): Promise<string> {
  // Only the start costs money. An empty job that nobody starts doesn't.
  const { job_id } = await request("/speech-to-text/job/v1", started, {
    free: true,
    body: {
      job_parameters: {
        model: "saaras:v4",
        mode: "transcribe",
        language_code: audio.language,
        timestamp_granularity: "word",
        keyterms: audio.names.slice(0, 50),
      },
    },
  });

  const { upload_urls } = await request("/speech-to-text/job/v1/upload-files", z.object({ upload_urls: files }), {
    free: true,
    body: { job_id, files: [audio.fileName] },
  });
  const target = upload_urls[audio.fileName]?.file_url;
  if (!target) throw new SarvamError("bad_reply", "no upload link");

  const sent = await fetch(target, {
    method: "PUT",
    headers: { "x-ms-blob-type": "BlockBlob", "Content-Type": audio.type },
    body: audio.data,
    signal: AbortSignal.timeout(60_000),
  });
  if (!sent.ok) throw new SarvamError("busy", "upload");

  await startOnce(request, job_id);
  return job_id;
}

/**
 * Starts a job. When the answer gets lost, the job itself says whether the start arrived, so it is
 * neither paid twice nor given up while it runs.
 */
async function startOnce(request: SarvamRequest, jobId: string) {
  const job = `/speech-to-text/job/v1/${encodeURIComponent(jobId)}`;
  const start = () => request(`${job}/start`, z.unknown(), { tries: 1 });
  try {
    await start();
  } catch (error) {
    if (!(error instanceof SarvamError) || (error.code !== "timeout" && error.code !== "busy")) throw error;
    const { job_state } = await request(`${job}/status`, status, { method: "GET" });
    if (job_state.toLowerCase() === "accepted") await start();
  }
}

export async function readSpeechJob(request: SarvamRequest, jobId: string): Promise<SpeechJob> {
  const job = await request(`/speech-to-text/job/v1/${encodeURIComponent(jobId)}/status`, status, { method: "GET" });
  const state = job.job_state.toLowerCase();
  if (state === "failed") return { state: "failed" };
  if (state !== "completed") return { state: "running" };

  const output = job.job_details?.find((d) => d.state === "Success")?.outputs?.[0]?.file_name;
  if (!output) return { state: "failed" };

  const { download_urls } = await request("/speech-to-text/job/v1/download-files", z.object({ download_urls: files }), {
    free: true,
    body: { job_id: jobId, files: [output] },
  });
  const link = download_urls[output]?.file_url;
  if (!link) throw new SarvamError("bad_reply", "no download link");

  const file = await fetch(link, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
  const parsed = transcript.safeParse(await file.json().catch(() => undefined));
  if (!file.ok || !parsed.success) throw new SarvamError("bad_reply", "transcript");

  return { state: "done", transcript: toTranscript(parsed.data) };
}
