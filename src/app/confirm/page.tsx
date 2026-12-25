import type { Metadata } from "next";

import { Confirm } from "@/features/family/confirm";
import { Page } from "@/ui/layout";

// The address carries a one-time key, so it must not reach search engines or other sites.
export const metadata: Metadata = { title: "Confirm", robots: { index: false }, referrer: "no-referrer" };

/** Every mail link lands here. See supabase/mail for the mails themselves. */
export default async function ConfirmPage({ searchParams }: PageProps<"/confirm">) {
  const { token_hash: token, type, for: goal } = await searchParams;
  return (
    <Page place="roofs">
      <Confirm kind={type === "recovery" || goal === "password" ? "recovery" : "signup"} token={typeof token === "string" && token ? token : null} />
    </Page>
  );
}
