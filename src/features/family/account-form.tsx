"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { browserClient } from "@/lib/supabase/client";
import { Button, ButtonLink } from "@/ui/button";
import { Field } from "@/ui/field";
import { Problem } from "@/ui/layout";
import { passwordRule, problemText } from "./auth-problems";
import { CheckMail } from "./check-mail";
import { returnAddress } from "./mail-link";

/** Email and password for the parent. Runs in the browser, so tries are counted per phone and not per server. */
export function AccountForm({ startWith }: { startWith: "create" | "sign-in" }) {
  const router = useRouter();
  const [mode, setMode] = useState(startWith);
  const [email, setEmail] = useState("");
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const creating = mode === "create";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const account = { email: email.trim(), password: String(new FormData(event.currentTarget).get("password")) };
    setBusy(true);
    setProblem("");

    const { auth } = browserClient();
    const { data, error } = creating
      ? await auth.signUp({ ...account, options: { emailRedirectTo: returnAddress("signup") } })
      : await auth.signInWithPassword(account);
    if (data.session) return router.replace("/open");

    setBusy(false);
    // For an email that already has an account, Supabase answers with a person who has no way to sign in.
    if (creating && data.user?.identities?.length === 0) return setProblem(problemText("user_already_exists"));
    if (error && error.code !== "email_not_confirmed") return setProblem(problemText(error.code));
    setUnconfirmed(true);
  }

  if (unconfirmed) return <CheckMail kind="signup" email={email.trim()} onChangeEmail={() => setUnconfirmed(false)} />;

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <h1 className="text-4xl md:text-5xl">{creating ? "Start your family" : "Welcome back"}</h1>
        <p className="mt-2 text-soft">
          {creating ? "A parent makes the account. Grandparents and kids only need a link." : "Sign in with the parent's email."}
        </p>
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
        minLength={creating ? 8 : undefined}
        autoComplete={creating ? "new-password" : "current-password"}
        hint={creating ? passwordRule : undefined}
        required
      />
      {problem && <Problem>{problem}</Problem>}
      <Button type="submit" disabled={busy}>
        {busy ? "One moment" : creating ? "Create account" : "Sign in"}
      </Button>
      {!creating && (
        <ButtonLink href="/start/forgot" look="quiet">
          Forgot password
        </ButtonLink>
      )}
      <Button
        look="quiet"
        onClick={() => {
          setMode(creating ? "sign-in" : "create");
          setProblem("");
        }}
      >
        {creating ? "I already have an account" : "I'm new here"}
      </Button>
      {creating && (
        <p className="text-center text-soft">
          Only looking? <ButtonLink href="/demo" look="quiet" className="min-h-11 px-1">Open the sample story</ButtonLink>
        </p>
      )}
    </form>
  );
}
