import { z } from "zod";

/** The child and parents are "family". They always make the connection offer, so two offers can't clash. */
const side = z.enum(["family", "elder"]);
export type Side = z.infer<typeof side>;

const id = z.uuid();
const sdp = z.string().min(1).max(50_000);
const round = z.number().int().min(1).max(1000);

const message = z.discriminatedUnion("kind", [
  /** A phone opened the line and asks who is there. */
  z.object({ kind: z.literal("hello"), side }),
  /** `who` is the member that calls. */
  z.object({ kind: z.literal("ring"), side, call: id, who: id }),
  z.object({ kind: z.literal("answer"), to: id, call: id, who: id }),
  /** The caller picked this phone. Any other phone that answered sees that it was too late. */
  z.object({ kind: z.literal("accept"), to: id, call: id }),
  z.object({ kind: z.literal("busy"), to: id }),
  /** The grandparent is recording a story. */
  z.object({ kind: z.literal("telling"), to: id, call: id }),
  z.object({ kind: z.literal("later"), to: id, call: id }),
  /** Connection details. `round` goes up each time the connection is started again. */
  z.object({ kind: z.literal("offer"), to: id, call: id, round, sdp }),
  z.object({ kind: z.literal("reply"), to: id, call: id, round, sdp }),
  z.object({
    kind: z.literal("path"),
    to: id,
    call: id,
    round,
    candidate: z.object({
      candidate: z.string().max(2000),
      sdpMid: z.string().max(100).nullish(),
      sdpMLineIndex: z.number().int().min(0).max(100).nullish(),
      usernameFragment: z.string().max(300).nullish(),
    }),
  }),
  /** "I can't hear you any more, start the connection again." */
  z.object({ kind: z.literal("again"), to: id, call: id }),
  z.object({ kind: z.literal("bye"), call: id }),
]);

const heard = z.intersection(z.object({ from: id }), message);

export type Body = z.infer<typeof message>;
/** `from` is one open page on one phone. It is new each time. */
export type Message = z.infer<typeof heard>;

/** Everyone in the family can write on the line, so anything that doesn't fit is dropped. */
export const readMessage = (raw: unknown): Message | null => heard.safeParse(raw).data ?? null;

/** Must match private.call_member in the database. */
export const lineName = (elderId: string) => `call:${elderId}`;
