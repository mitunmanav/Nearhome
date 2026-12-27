"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { browserClient } from "@/lib/supabase/client";
import { Button, ButtonLink } from "@/ui/button";
import { Field } from "@/ui/field";
import { Problem } from "@/ui/layout";
import { problemText } from "./auth-problems";
import { CheckMail } from "./check-mail";

/** Email and password, for accounts made before December 27, 2026. Runs in the browser, so tries are counted per phone and not per server. */
export function AccountForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const account = { email: email.trim(), password: String(new FormData(event.currentTarget).get("password")) };
    setBusy(true);
    setProblem("");

    const { data, error } = await browserClient().auth.signInWithPassword(account);
    if (data.session) return router.replace("/open");

    setBusy(false);
    if (error && error.code !== "email_not_confirmed") return setProblem(problemText(error.code));
    setUnconfirmed(true);
  }

  if (unconfirmed) return <CheckMail kind="signup" email={email.trim()} onChangeEmail={() => setUnconfirmed(false)} />;

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <h1 className="text-4xl md:text-5xl">Welcome back</h1>
        <p className="mt-2 text-soft">Sign in with the parent&apos;s email.</p>
      </div>
      <Field
        label="Your email"
        name="email"
        type="email"
        autoComplete="email"
        autoCapitalize="none"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
      />
      <Field
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      {problem && <Problem>{problem}</Problem>}
      <Button type="submit" disabled={busy}>
        {busy ? "One moment" : "Sign in"}
      </Button>
      <ButtonLink href="/start/forgot" look="quiet">
        Forgot password
      </ButtonLink>
      <ButtonLink href="/start" look="quiet">
        Start a new family
      </ButtonLink>
    </form>
  );
}
