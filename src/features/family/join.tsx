"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { browserClient } from "@/lib/supabase/client";
import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";

const problems: Record<string, string> = {
  link_not_valid: "This link was replaced by a newer one. Ask your family for the new link.",
  link_already_used: "This link already opened on another phone. Ask your family for a new link.",
  link_expired: "This link is older than 7 days. Ask your family for a new link.",
  already_in_family: "This phone already belongs to someone in this family. Open the link on the other person's phone.",
  anonymous_provider_disabled: "Links aren't switched on yet. The person who runs this site needs to allow them.",
  over_request_rate_limit: "Too many tries. Wait a few minutes, then try again.",
};

/**
 * The link is spent only by this tap. Chat apps open links by themselves to
 * draw a preview, and that must not use it up.
 */
export function Join({ token, label, busyLabel }: { token: string; label: string; busyLabel: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function join() {
    setBusy(true);
    setProblem("");
    const db = browserClient();
    const code = await (async () => {
      const { data } = await db.auth.getSession();
      if (!data.session) {
        const { error } = await db.auth.signInAnonymously();
        if (error) return error.code ?? "network";
      }
      const { data: role, error } = await db.rpc("accept_invite", { token });
      if (error) return error.message;
      router.replace(role === "grandparent" ? "/tell" : "/kid");
      return "";
    })();
    if (!code) return;
    setBusy(false);
    setProblem(problems[code] ?? "It didn't open. Check your internet, then try again.");
  }

  return (
    <div className="flex flex-col gap-4">
      <Button onClick={join} disabled={busy} className="min-h-16 text-xl">
        {busy ? busyLabel : label}
      </Button>
      {problem && <Problem>{problem}</Problem>}
    </div>
  );
}
