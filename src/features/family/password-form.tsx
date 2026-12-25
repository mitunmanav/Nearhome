"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { browserClient } from "@/lib/supabase/client";
import { Button } from "@/ui/button";
import { Field } from "@/ui/field";
import { Problem } from "@/ui/layout";
import { passwordRule, problemText } from "./auth-problems";

export function PasswordForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password"));
    setBusy(true);
    setProblem("");
    const { error } = await browserClient().auth.updateUser({ password });
    if (!error) return router.replace("/open");
    setBusy(false);
    setProblem(problemText(error.code));
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <h1 className="text-4xl md:text-5xl">Your new password</h1>
      <Field label="New password" name="password" type="password" minLength={8} autoComplete="new-password" hint={passwordRule} required />
      {problem && <Problem>{problem}</Problem>}
      <Button type="submit" disabled={busy}>
        {busy ? "Saving" : "Save password"}
      </Button>
    </form>
  );
}
