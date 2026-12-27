"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";

import { Button } from "@/ui/button";
import { Field } from "@/ui/field";
import { Problem } from "@/ui/layout";

import { deleteFamily, renameFamily } from "./actions";
import { plainName } from "./names";

const noAnswer = "That didn't go through. Check the internet, then try again.";

export function RenameFamily({ name, save = renameFamily }: { name: string; save?: typeof renameFamily }) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(name);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    start(async () => {
      const failed = await save(draft).catch(() => noAnswer);
      setProblem(failed ?? "");
      if (failed) return;
      setOpen(false);
      button.current?.focus();
    });
  };

  return (
    <div>
      <Button ref={button} look="quiet" className="-ml-3" aria-expanded={open} onClick={() => setOpen(!open)}>
        Change the family&apos;s name
      </Button>
      {open && (
        <form onSubmit={submit} className="animate-arrive mt-2 flex max-w-md flex-col gap-4 rounded-3xl bg-sheet p-5">
          <Field autoFocus label="Family's name" value={draft} onChange={(event) => setDraft(event.target.value)} autoComplete="off" maxLength={60} required />
          {problem && <Problem>{problem}</Problem>}
          <Button type="submit" look="plain" className="self-start" disabled={busy}>
            {busy ? "Saving" : "Save"}
          </Button>
        </form>
      )}
    </div>
  );
}

/** For the owner only. Typing the name makes sure that nobody does this by mistake. */
export function DeleteFamily({ name, guest = false, remove = deleteFamily }: { name: string; guest?: boolean; remove?: typeof deleteFamily }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    // When it worked, the server signs this phone out and goes to the first page.
    start(async () => setProblem((await remove(typed).catch(() => noAnswer)) ?? ""));
  };

  return (
    <div>
      <Button look="alarm" className="-ml-3" aria-expanded={open} onClick={() => setOpen(!open)}>
        Delete this family
      </Button>
      {open && (
        <form onSubmit={submit} className="animate-arrive mt-2 flex max-w-xl flex-col gap-4 rounded-3xl border-2 border-alarm p-5">
          <p>
            Every recording, drawing, recipe, question and name in this family is deleted, for everyone, and every phone is out. It can&apos;t be brought back. Nearhome keeps no copy of the voices. What Sarvam still holds goes by its own rules.
          </p>
          <p className="text-soft">
            {guest
              ? "Notes of what the work cost stay. They name nobody."
              : "Your sign-in stays, without a family. So do notes of what the computer's work cost, which name nobody."}
          </p>
          <Field autoFocus label={`Type ${name}`} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={80} required />
          {problem && <Problem>{problem}</Problem>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" look="alarm" className="border-2 border-alarm px-6 no-underline" disabled={busy || plainName(typed) !== plainName(name)}>
              {busy ? "Deleting. Keep this page open" : "Delete everything"}
            </Button>
            <Button look="quiet" onClick={() => setOpen(false)} disabled={busy}>
              Keep the family
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
