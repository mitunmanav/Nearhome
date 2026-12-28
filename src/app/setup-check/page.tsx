import type { Metadata } from "next";
import { connection } from "next/server";
import { z } from "zod";

import { callServers, relaySettings } from "@/features/call/relay";
import { supabaseIsSet, supabaseKey, supabaseUrl } from "@/lib/env";
import { phoneConnect, phoneSettings } from "@/lib/sarvam/phone";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Setup check", robots: { index: false } };

/** "ask" is for things that only a real try can show. "optional" is for what most sites don't need. "extra" is for things that work without, but better with. */
type Check = { name: string; state: "done" | "missing" | "ask" | "extra" | "optional"; note: string };

const states = {
  done: { label: "Done", color: "text-leaf" },
  missing: { label: "Missing", color: "text-alarm" },
  ask: { label: "Try it", color: "text-soft" },
  extra: { label: "Optional, but advised", color: "text-soft" },
  optional: { label: "Optional", color: "text-soft" },
};

const authSettings = z.object({ external: z.object({ anonymous_users: z.boolean() }) });

const connecting: Record<ReturnType<typeof phoneConnect>, Check[]> = {
  off: [],
  in: [{ name: "Asha connects calls that come in", state: "done", note: "" }],
  both: [{ name: "Asha connects calls that come in, and calls that she starts", state: "done", note: "" }],
};

async function ask(path: string, init?: RequestInit) {
  if (!supabaseIsSet) return null;
  const response = await fetch(`${supabaseUrl}${path}`, {
    ...init,
    headers: { apikey: supabaseKey, "content-type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  }).catch(() => null);
  return response?.ok ? response : null;
}

async function runChecks(): Promise<Check[]> {
  const [settingsReply, tablesReply, relay] = await Promise.all([
    ask("/auth/v1/settings"),
    ask("/rest/v1/rpc/peek_invite", { method: "POST", body: JSON.stringify({ token: "0".repeat(32) }) }),
    relaySettings() ? callServers().then((found) => found.relay) : null,
  ]);
  const settings = authSettings.safeParse(await settingsReply?.json().catch(() => null)).data;

  const yes = (ok: boolean) => (ok ? "done" : "missing");
  const signInPage = "In Supabase, open Authentication, then Sign In / Providers.";

  return [
    { name: "Database address and key", state: yes(supabaseIsSet), note: "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in your hosting settings, then deploy again." },
    { name: "Database tables", state: yes(tablesReply !== null), note: "Run the files in supabase/migrations, in order, on your Supabase project." },
    { name: "Families and links open without a password", state: yes(settings?.external.anonymous_users === true), note: `${signInPage} Turn on Allow anonymous sign-ins and save.` },
    { name: "Sarvam key", state: yes(Boolean(process.env.SARVAM_API_KEY)), note: "Add SARVAM_API_KEY in your hosting settings, then deploy again. Recording works without it, cards wait for it." },
    {
      name: "Relay for calls",
      state: relay === null ? "extra" : yes(relay),
      note:
        relay === null
          ? "Calls work without it on many networks, but often not on mobile data. Make an account at Metered, add METERED_DOMAIN and METERED_SECRET_KEY in your hosting settings, then deploy again."
          : "Metered didn't answer. Check METERED_DOMAIN and METERED_SECRET_KEY. Until then, calls work only on networks that let two phones connect directly.",
    },
    {
      name: "Phone helper",
      state: phoneSettings() ? "done" : "optional",
      note: "Everything works without it. For a number that any phone can ring, follow docs/PHONE-HELPER.md. It needs NEARHOME_SECRET, the four SARVAM_PHONE settings and the three SARVAM_AGENTS settings for key, organization and workspace. Until all of them are right, nothing about it shows.",
    },
    ...connecting[phoneConnect()],
  ];
}

/** Tells whoever runs the site what is still missing. It only says yes or no, and never shows a key. */
export default async function SetupCheck() {
  await connection();
  const checks = await runChecks();
  const missing = checks.filter((check) => check.state === "missing").length;

  return (
    <Page place="bridge">
      <h1 className="text-4xl md:text-5xl">{missing ? `${missing} ${missing === 1 ? "thing is" : "things are"} left to set up` : "Everything needed is set up"}</h1>
      <ul className="mt-6 divide-y-2 divide-line rounded-3xl bg-sheet px-5">
        {checks.map((check) => (
          <li key={check.name} className="py-4">
            <p className="flex justify-between gap-4 font-semibold">
              {check.name}
              <span className={`shrink-0 ${states[check.state].color}`}>{states[check.state].label}</span>
            </p>
            {check.state !== "done" && <p className="mt-1 text-soft wrap-anywhere">{check.note}</p>}
          </li>
        ))}
      </ul>
    </Page>
  );
}
