"use client";

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";

import { Button } from "@/ui/button";
import { Field } from "@/ui/field";
import { Problem } from "@/ui/layout";

import { showPhone } from "./phone-number";

type Props = {
  number: string | null;
  add: string;
  change: string;
  /** What the number is for and who sees it, said before anybody types one. */
  children: ReactNode;
  hint: string;
  /** Saves what was typed, or removes the number when it is empty. Answers a problem to show, or nothing. */
  save: (typed: string) => Promise<string | undefined>;
};

/** One phone number: shown, added, changed or removed. */
export function NumberForm({ number, add, change, children, hint, save }: Props) {
  const opener = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();

  const toggle = () => {
    setTyped(number ? showPhone(number) : "");
    setProblem("");
    setOpen(!open);
  };
  const close = () => {
    setOpen(false);
    opener.current?.focus();
  };
  const send = (text: string) =>
    start(async () => {
      const failed = await save(text).catch(() => "That wasn't saved. Check the internet, then try again.");
      setProblem(failed ?? "");
      if (!failed) close();
    });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    send(typed);
  };

  return (
    <div className="w-full">
      <Button ref={opener} look="quiet" className="-ml-3" aria-expanded={open} onClick={toggle}>
        {number ? change : add}
      </Button>
      {number && !open && <p className="text-sm text-soft">{showPhone(number)}</p>}
      {open && (
        <form onSubmit={submit} className="animate-arrive mt-2 flex w-full max-w-md flex-col gap-4 rounded-3xl bg-sky p-5">
          <p>{children}</p>
          <Field autoFocus type="tel" label="Phone number" hint={hint} value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" maxLength={30} required />
          {problem && <Problem>{problem}</Problem>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" look="plain" disabled={busy}>
              {busy ? "Saving" : "Save"}
            </Button>
            {number && (
              <Button look="alarm" onClick={() => send("")} disabled={busy}>
                Remove the number
              </Button>
            )}
            <Button look="quiet" onClick={close} disabled={busy}>
              Leave it
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
