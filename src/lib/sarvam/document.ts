import { z } from "zod";

import { readUpTo } from "@/lib/read-up-to";
import { unzipText } from "@/lib/unzip";

import { SarvamError, type SarvamRequest } from "./client";

/** Document AI: a photo of a page to text, as a job. `confidence` is null when Sarvam didn't say how sure it is. */

export type PageBlock = { text: string; kind: string; confidence: number | null };
export type PageJob = { state: "running" } | { state: "failed" } | { state: "done"; blocks: PageBlock[] };

const started = z.object({ job_id: z.string().min(1) });
const status = z.object({ status: z.string() });
const results = z.object({
  documents: z.array(
    z.object({
      pages: z
        .array(
          z.object({
            page_num: z.number().nullish(),
            blocks: z.array(z.object({ block_id: z.string().nullish(), text: z.string().nullish(), layout_tag: z.string().nullish(), reading_order: z.number().nullish() })).nullish(),
          }),
        )
        .nullish(),
    }),
  ),
});
const download = z.object({ url: z.url({ protocol: /^https$/ }), headers: z.record(z.string(), z.string()).nullish() });

const mostZipBytes = 10_000_000;

export async function startPageJob(request: SarvamRequest, photo: { data: Blob; fileName: string; language: string }): Promise<string> {
  const form = new FormData();
  form.set("file", photo.data, photo.fileName);
  form.set("language", photo.language);
  form.set("content_type", "handwritten");
  form.set("output_format", "json");
  // If the first answer gets lost, the same key brings back the same job and not a second bill.
  const { job_id } = await request("/doc-ai/v1/job/parse", started, { body: form, timeoutMs: 60_000, headers: { "Idempotency-Key": crypto.randomUUID() }, free: true });
  return job_id;
}

export async function readPageJob(request: SarvamRequest, jobId: string): Promise<PageJob> {
  const job = `/doc-ai/v1/job/${encodeURIComponent(jobId)}`;
  const { status: state } = await request(`${job}/status`, status, { method: "GET" });
  if (state === "failed" || state === "rejected") return { state: "failed" };
  if (state !== "completed" && state !== "partially_completed") return { state: "running" };

  const { documents } = await request(`${job}/results`, results, { method: "GET" });
  const sure = await confidences(request, job);
  const blocks = documents
    .flatMap((document) => document.pages ?? [])
    .sort((a, b) => (a.page_num ?? 0) - (b.page_num ?? 0))
    .flatMap((page) => [...(page.blocks ?? [])].sort((a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0)))
    .map((block) => ({ text: block.text ?? "", kind: block.layout_tag ?? "", confidence: sure.get(block.block_id ?? "") ?? null }));
  return { state: "done", blocks };
}

/**
 * How sure Sarvam is of each block. Only the ZIP says so, not the plain results. Its docs name the
 * fields but show no whole file, so this looks for them at any depth. Without an answer the map
 * stays empty, and then every line becomes a question for the family.
 */
async function confidences(request: SarvamRequest, job: string) {
  const found = new Map<string, number>();
  try {
    const { url, headers } = await request(`${job}/download-url`, download, { method: "GET" });
    const response = await fetch(url, { headers: headers ?? {}, signal: AbortSignal.timeout(20_000), cache: "no-store" });
    const zip = response.ok ? await readUpTo(response.body, mostZipBytes) : null;
    if (!zip) throw new SarvamError("bad_reply", "zip");
    for (const text of unzipText(Buffer.from(await zip.arrayBuffer()), (name) => name.endsWith(".json"))) collect(JSON.parse(text), found);
  } catch (error) {
    if (error instanceof SarvamError && error.code === "no_credit") throw error;
  }
  if (!found.size) console.warn(JSON.stringify({ event: "recipe_confidence_missing", code: "none" }));
  return found;
}

function collect(value: unknown, found: Map<string, number>) {
  if (Array.isArray(value)) return value.forEach((item) => collect(item, found));
  if (typeof value !== "object" || value === null) return;
  if ("block_id" in value && "confidence" in value && typeof value.block_id === "string" && typeof value.confidence === "number" && value.confidence >= 0 && value.confidence <= 1) {
    found.set(value.block_id, value.confidence);
  }
  Object.values(value).forEach((item) => collect(item, found));
}
