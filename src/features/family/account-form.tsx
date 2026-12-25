"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { browserClient } from "@/lib/supabase/client";
import { Button } from "@/ui/button";
import { Field } from "@/ui/field";
import { Problem } from "@/ui/layout";

const problems: Record<string, string> = {
  invalid_credentials: "Email or password is wrong. Check both and try again.",
  user_already_exists: "This email already has an account. Sign in instead.",
  weak_password: "Pick a longer password, at least 8 letters or numbers.",
  email_address_invalid: "This email address doesn't look right. Check it.",
  email_not_confirmed: "Open the mail we sent you and tap the link in it. Then sign in here.",
  over_request_rate_limit: "Too many tries. Wait a few minutes, then try again.",
};

/** Email and password for the parent. Runs in the browser, so tries are counted per phone and not per server. */
export function AccountForm({ startWith }: { startWith: "create" | "sign-in" }) {
  const router = useRouter();
  const [mode, setMode] = useState(startWith);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const creating = mode === "create";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const account = { email: String(form.get("email")).trim(), password: String(form.get("password")) };
    setBusy(true);
    setProblem("");

    const { auth } = browserClient();
    const { data, error } = creating ? await auth.signUp(account) : await auth.signInWithPassword(account);
    if (data.session) return router.replace("/open");

    setBusy(false);
    setProblem(problems[error ? (error.code ?? "") : "email_not_confirmed"] ?? "That didn't work. Check your internet, then try again.");
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <h1 className="text-4xl">{creating ? "Start your family" : "Welcome back"}</h1>
        <p className="mt-2 text-soft">
          {creating ? "A parent makes the account. Grandparents and kids only need a link." : "Sign in with the parent's email."}
        </p>
      </div>
      <Field label="Your email" name="email" type="email" autoComplete="email" autoCapitalize="none" required />
      <Field
        label="Password"
        name="password"
        type="password"
        minLength={creating ? 8 : undefined}
        autoComplete={creating ? "new-password" : "current-password"}
        hint={creating ? "At least 8 letters or numbers" : undefined}
        required
      />
      {problem && <Problem>{problem}</Problem>}
      <Button type="submit" disabled={busy}>
        {busy ? "One moment" : creating ? "Create account" : "Sign in"}
      </Button>
      <Button
        look="quiet"
        onClick={() => {
          setMode(creating ? "sign-in" : "create");
          setProblem("");
        }}
      >
        {creating ? "I already have an account" : "I'm new here"}
      </Button>
    </form>
  );
}
