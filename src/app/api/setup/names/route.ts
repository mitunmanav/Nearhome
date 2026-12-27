import { mostSetupBytes, mostSetupSeconds, readNames, setupSound, spokenRules, type SetupReply } from "@/features/family/spoken";
import { extensionFor, plainType } from "@/features/record/format";
import { supabaseIsSet } from "@/lib/env";
import { readUpTo } from "@/lib/read-up-to";
import { sarvamClient, SarvamError } from "@/lib/sarvam/client";
import { dictate } from "@/lib/sarvam/dictate";
import { soundSeconds } from "@/lib/sound/length";
import { currentUser, serverClient } from "@/lib/supabase/server";
import { LimitReached, reserveUsage } from "@/lib/usage";

export const maxDuration = 60;

const answer = (reply: SetupReply, status = 200) => Response.json(reply, { status, headers: { "cache-control": "no-store" } });
const no = (problem: Extract<SetupReply, { ok: false }>["problem"], status: number) => answer({ ok: false, problem }, status);

/** Names said aloud, for a parent who is setting up. The recording is the body. It is kept nowhere. */
export async function POST(request: Request) {
  if (!process.env.SARVAM_API_KEY || !supabaseIsSet) return no("closed", 503);
  const user = await currentUser();
  // Only no session is refused here. The database decides who may spend money on names.
  if (!user) return no("closed", 401);
  const type = setupSound.safeParse(plainType(request.headers.get("content-type") ?? "")).data;
  if (!type) return no("unclear", 400);

  try {
    const bytes = await readUpTo(request.body, mostSetupBytes);
    if (!bytes?.size) return no("unclear", bytes ? 400 : 413);
    const sound = new Blob([bytes], { type });
    // The same price is noted for each recording, so a longer one, or one of unknown length, goes nowhere.
    const seconds = await soundSeconds(sound);
    if (seconds === null || seconds > mostSetupSeconds) return no("length", 422);
    // A new number for each recording, so each one is noted and counts toward the day.
    await reserveUsage(await serverClient(), crypto.randomUUID(), "setup");
    const said = await dictate(sarvamClient(), { data: sound, fileName: `names.${extensionFor(type)}`, rules: spokenRules });
    const names = readNames(said);
    return names ? answer({ ok: true, names }) : no("unclear", 422);
  } catch (error) {
    const known = error instanceof SarvamError || error instanceof LimitReached;
    // A short code only. Never a name.
    console.warn(JSON.stringify({ event: "setup_names_failed", code: known ? error.code : "unexpected" }));
    if (error instanceof LimitReached) return no("enough", 429);
    return error instanceof SarvamError && error.code === "bad_reply" ? no("unclear", 422) : no("closed", 503);
  }
}
