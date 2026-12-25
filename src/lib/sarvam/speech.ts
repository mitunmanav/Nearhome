import { z } from "zod";

import { SarvamError, type SarvamRequest } from "./client";

/** Saaras batch jobs: long recordings to text, with a time for every word. */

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

export async function startSpeechJob(
  request: SarvamRequest,
  audio: { data: Blob; fileName: string; type: string; language: string; names: string[] },
): Promise<string> {
  const { job_id } = await request("/speech-to-text/job/v1", started, {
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

  await request(`/speech-to-text/job/v1/${encodeURIComponent(job_id)}/start`, z.unknown());
  return job_id;
}

export async function readSpeechJob(request: SarvamRequest, jobId: string): Promise<SpeechJob> {
  const job = await request(`/speech-to-text/job/v1/${encodeURIComponent(jobId)}/status`, status, { method: "GET" });
  const state = job.job_state.toLowerCase();
  if (state === "failed") return { state: "failed" };
  if (state !== "completed") return { state: "running" };

  const output = job.job_details?.find((d) => d.state === "Success")?.outputs?.[0]?.file_name;
  if (!output) return { state: "failed" };

  const { download_urls } = await request("/speech-to-text/job/v1/download-files", z.object({ download_urls: files }), {
    body: { job_id: jobId, files: [output] },
  });
  const link = download_urls[output]?.file_url;
  if (!link) throw new SarvamError("bad_reply", "no download link");

  const file = await fetch(link, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
  const parsed = transcript.safeParse(await file.json().catch(() => undefined));
  if (!file.ok || !parsed.success) throw new SarvamError("bad_reply", "transcript");

  return {
    state: "done",
    transcript: {
      text: parsed.data.transcript,
      words: (parsed.data.words ?? []).map((w) => ({ text: w.text, start: w.start ?? null, end: w.end ?? null })),
    },
  };
}
