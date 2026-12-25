import type { Metadata } from "next";
import { connection } from "next/server";
import { z } from "zod";

import { supabaseIsSet, supabaseKey, supabaseUrl } from "@/lib/env";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Setup check", robots: { index: false } };

type Check = { name: string; ok: boolean; fix: string };

const authSettings = z.object({ external: z.object({ anonymous_users: z.boolean() }), mailer_autoconfirm: z.boolean() });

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
  const [settingsReply, tablesReply] = await Promise.all([
    ask("/auth/v1/settings"),
    ask("/rest/v1/rpc/peek_invite", { method: "POST", body: JSON.stringify({ token: "0".repeat(32) }) }),
  ]);
  const settings = authSettings.safeParse(await settingsReply?.json().catch(() => null)).data;

  return [
    { name: "Database address and key", ok: supabaseIsSet, fix: "Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in your hosting settings, then deploy again." },
    { name: "Database tables", ok: tablesReply !== null, fix: "Run the files in supabase/migrations, in order, on your Supabase project." },
    { name: "Links open without a password", ok: settings?.external.anonymous_users === true, fix: "In Supabase, open Authentication, then Sign In / Providers. Turn on Allow anonymous sign-ins and save." },
    { name: "Parents can sign in right away", ok: settings?.mailer_autoconfirm === true, fix: "In Supabase, open Authentication, then Sign In / Providers, then Email. Turn off Confirm email and save." },
    { name: "Sarvam key", ok: Boolean(process.env.SARVAM_API_KEY), fix: "Add SARVAM_API_KEY in your hosting settings, then deploy again. Recording works without it, cards wait for it." },
  ];
}

/** Tells whoever runs the site what is still missing. It only says yes or no, and never shows a key. */
export default async function SetupCheck() {
  await connection();
  const checks = await runChecks();
  const missing = checks.filter((check) => !check.ok).length;

  return (
    <Page>
      <h1 className="text-4xl">{missing ? `${missing} ${missing === 1 ? "thing is" : "things are"} left to set up` : "Everything is set up"}</h1>
      <ul className="mt-6 divide-y-2 divide-line rounded-3xl bg-sheet px-5">
        {checks.map((check) => (
          <li key={check.name} className="py-4">
            <p className="flex justify-between gap-4 font-semibold">
              {check.name}
              <span className={check.ok ? "text-leaf" : "text-alarm"}>{check.ok ? "Done" : "Missing"}</span>
            </p>
            {!check.ok && <p className="mt-1 text-soft">{check.fix}</p>}
          </li>
        ))}
      </ul>
    </Page>
  );
}
