"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";

import { Button } from "@/ui/button";
import { Field } from "@/ui/field";
import { Problem } from "@/ui/layout";

import { saveElderPhone } from "./actions";
import { showPhone } from "./phone-number";

type Props = { elderId: string; name: string; number: string | null; save?: typeof saveElderPhone };

/** A grandparent's phone number, for a normal call. It works for a button phone too. */
export function ElderPhone({ elderId, name, number, save = saveElderPhone }: Props) {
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
      const failed = await save(elderId, text).catch(() => "That wasn't saved. Check the internet, then try again.");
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
        {number ? "Change the phone number" : "Add a phone number"}
      </Button>
      {number && !open && <p className="text-sm text-soft">{showPhone(number)}</p>}
      {open && (
        <form onSubmit={submit} className="animate-arrive mt-2 flex w-full max-w-md flex-col gap-4 rounded-3xl bg-sky p-5">
          <p>
            For a normal phone call to {name}, also on a button phone. Ask {name} first. Parents and children in this family can see the number and call it.
          </p>
          <Field
            autoFocus
            type="tel"
            label="Phone number"
            hint="Outside India, start with + and the country, such as +1."
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            maxLength={30}
            required
          />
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
