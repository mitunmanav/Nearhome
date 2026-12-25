"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { browserClient } from "@/lib/supabase/client";
import { Button, ButtonLink } from "@/ui/button";
import { Problem, Waiting } from "@/ui/layout";
import { problemText } from "./auth-problems";
import { AskForLink } from "./check-mail";
import type { MailKind } from "./mail-link";

type State = "ready" | "busy" | "checking" | "old" | "sign-in";

/**
 * Finishes a link from a mail, in any browser. Links that carry their own
 * token wait for a tap, because mail apps open links by themselves to scan them.
 */
export function Confirm({ kind, token }: { kind: MailKind; token: string | null }) {
  const router = useRouter();
  const [state, setState] = useState<State>(token ? "ready" : "checking");
  const [problem, setProblem] = useState("");
  const forPassword = kind === "recovery";

  const done = useCallback(() => router.replace(forPassword ? "/password" : "/open"), [router, forPassword]);

  // Supabase's own mail text checks the link first, then sends people here with the result in the address.
  useEffect(() => {
    if (token) return;
    const result = new URLSearchParams(`${window.location.search.slice(1)}&${window.location.hash.slice(1)}`);
    void (async () => {
      if (result.has("error") || result.has("error_code")) return setState("old");
      const { auth } = browserClient();
      const { error } = await auth.initialize();
      const { data } = await auth.getSession();
      if (!error && data.session) return done();
      // The email is confirmed by now, but only the browser that asked can be signed in this way.
      setState(result.has("code") && !forPassword ? "sign-in" : "old");
    })();
  }, [token, forPassword, done]);

  const confirm = async () => {
    if (!token) return;
    setState("busy");
    setProblem("");
    const { error } = await browserClient().auth.verifyOtp({ token_hash: token, type: forPassword ? "recovery" : "email" });
    if (!error) return done();
    if (error.code === "otp_expired" || error.status === 403) return setState("old");
    setState("ready");
    setProblem(problemText(error.code));
  };

  if (state === "checking") return <Waiting label="Checking your link" className="h-40" />;

  if (state === "sign-in") {
    return (
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="text-4xl md:text-5xl">Your email is confirmed</h1>
          <p className="mt-2 text-soft">Now sign in with your email and password.</p>
        </div>
        <ButtonLink href="/start?have=account">Sign in</ButtonLink>
      </div>
    );
  }

  if (state === "old") {
    return (
      <div className="flex flex-col gap-3">
        <AskForLink
          kind={kind}
          title="This link is too old"
          text={`Each link works once, and only for a short time. ${forPassword ? "Get a new one to pick your password." : "Get a new one, or sign in if you already used it."}`}
        />
        {!forPassword && (
          <ButtonLink href="/start?have=account" look="quiet">
            Sign in
          </ButtonLink>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-4xl md:text-5xl">{forPassword ? "Pick a new password" : "One last tap"}</h1>
        <p className="mt-2 text-soft">{forPassword ? "Tap to go on. This link works once." : "Tap to confirm that this email is yours."}</p>
      </div>
      {problem && <Problem>{problem}</Problem>}
      <Button onClick={confirm} disabled={state === "busy"}>
        {state === "busy" ? "One moment" : forPassword ? "Go on" : "Confirm my email"}
      </Button>
    </div>
  );
}
