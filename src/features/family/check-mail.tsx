"use client";

import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/ui/button";
import { Field } from "@/ui/field";
import { Problem } from "@/ui/layout";
import { sendMailLink, type MailKind } from "./mail-link";

/** Supabase sends one mail a minute to the same person. */
const waitSeconds = 60;

type Props = { kind: MailKind; email: string; onChangeEmail: () => void };

/** Shown after a mail went out. Says where it went, and sends it again if it got lost. */
export function CheckMail({ kind, email, onChangeEmail }: Props) {
  const [left, setLeft] = useState(waitSeconds);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  const waiting = left > 0;

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setLeft((seconds) => seconds - 1), 1_000);
    return () => clearInterval(timer);
  }, [waiting]);

  const again = async () => {
    setBusy(true);
    setNote("");
    const failed = await sendMailLink(kind, email);
    setBusy(false);
    setProblem(failed);
    if (failed) return;
    setNote("Sent again. Use the newest mail, older links stop working.");
    setLeft(waitSeconds);
  };

  return (
    <div className="animate-arrive flex flex-col gap-5">
      <div>
        <h1 className="text-4xl md:text-5xl">Check your mail</h1>
        <p className="mt-3 text-lg">
          {kind === "signup" ? "We sent a link to " : "If this email has an account, a link is on its way to "}
          <strong className="break-words">{email}</strong>.
        </p>
        <p className="mt-2 text-soft">
          {kind === "signup" ? "Tap it to finish, on this phone or any other." : "Tap it to pick a new password, on this phone or any other."} It can take a
          minute. If you don&apos;t see it, look in spam.
        </p>
      </div>
      {note && (
        <p role="status" className="font-medium text-leaf">
          {note}
        </p>
      )}
      {problem && <Problem>{problem}</Problem>}
      <Button look="plain" onClick={again} disabled={busy || waiting} className="tabular-nums">
        {busy ? "Sending" : waiting ? `Send again in ${left}` : "Send again"}
      </Button>
      <Button look="quiet" onClick={onChangeEmail}>
        Use another email
      </Button>
    </div>
  );
}

/** Asks for an email address and sends a fresh link there. */
export function AskForLink({ kind, title, text }: { kind: MailKind; title: string; text: string }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    const failed = await sendMailLink(kind, email.trim());
    setBusy(false);
    setProblem(failed);
    setSent(!failed);
  };

  if (sent) return <CheckMail kind={kind} email={email.trim()} onChangeEmail={() => setSent(false)} />;

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div>
        <h1 className="text-4xl md:text-5xl">{title}</h1>
        <p className="mt-2 text-soft">{text}</p>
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
      {problem && <Problem>{problem}</Problem>}
      <Button type="submit" disabled={busy}>
        {busy ? "Sending" : "Send me a link"}
      </Button>
    </form>
  );
}
