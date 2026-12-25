import { z } from "zod";

/** What the server answers when a grandparent asks to hear a drawing. The page and the server share this file. */
export const aloudReply = z.discriminatedUnion("ok", [
  z.object({ ok: z.literal(true), text: z.string(), language: z.string(), url: z.string().nullable() }),
  z.object({ ok: z.literal(false), problem: z.enum(["failed", "enough"]) }),
]);
export type AloudReply = z.infer<typeof aloudReply>;

export async function askAloud(drawingId: string): Promise<AloudReply> {
  const response = await fetch(`/api/drawings/${drawingId}/words`, { method: "POST" });
  return aloudReply.parse(await response.json());
}
