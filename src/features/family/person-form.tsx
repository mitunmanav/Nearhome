"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";

import { languages } from "@/lib/languages";
import type { MemberRole } from "@/lib/supabase/types";
import { Button } from "@/ui/button";
import { Field, Select } from "@/ui/field";
import { Problem } from "@/ui/layout";

import { addPerson, changePerson } from "./actions";

const real = { addPerson, changePerson };
export type PersonActions = typeof real;

type Props = {
  role: MemberRole;
  /** Nothing for somebody new. */
  person?: { id: string; name: string; calledAs: string; language: string };
  onDone: () => void;
  actions?: PersonActions;
};

/** The same few questions for a new person and for changing one. Only a grandparent has all three. */
export function PersonForm({ role, person, onDone, actions = real }: Props) {
  const [name, setName] = useState(person?.name ?? "");
  const [calledAs, setCalledAs] = useState(person?.calledAs ?? "");
  const [language, setLanguage] = useState(person?.language ?? "");
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const elder = role === "grandparent";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    start(async () => {
      const failed = await (person
        ? actions.changePerson(person.id, { name, ...(elder && { calledAs, language }) })
        : actions.addPerson(elder ? { role: "grandparent", name, calledAs, language } : { role: "child", name })
      ).catch(() => "That wasn't saved. Check the internet, then try again.");
      setProblem(failed ?? "");
      if (!failed) onDone();
    });
  };

  return (
    <form onSubmit={submit} className="animate-arrive mt-2 flex w-full max-w-md flex-col gap-4 rounded-3xl bg-sheet p-5">
      {/* It opens because somebody just asked for it. */}
      <Field autoFocus label={role === "parent" ? "Your name" : elder ? "Grandparent's name" : "Child's name"} value={name} onChange={(event) => setName(event.target.value)} autoComplete="off" maxLength={40} required />
      {elder && (
        <>
          <Field label="What do the children call them?" hint="Nani, Dada, Paati" value={calledAs} onChange={(event) => setCalledAs(event.target.value)} autoComplete="off" maxLength={40} required />
          <Select label="Which language do they tell stories in?" value={language} onChange={(event) => setLanguage(event.target.value)} required>
            <option value="" disabled>
              Pick a language
            </option>
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.english === l.native ? l.english : `${l.english}, ${l.native}`}
              </option>
            ))}
          </Select>
          {person && <p className="text-sm text-soft">A new language is for new stories, and for the words on their own screen. Stories they already told stay as they are.</p>}
        </>
      )}
      {problem && <Problem>{problem}</Problem>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" look="plain" disabled={busy}>
          {busy ? "Saving" : person ? "Save" : "Add"}
        </Button>
        <Button look="quiet" onClick={onDone} disabled={busy}>
          Leave it
        </Button>
      </div>
    </form>
  );
}

/** A button that opens the form under it. The button stays, so the keyboard doesn't lose its place. */
export function PersonFormButton({ label, ...form }: Omit<Props, "onDone"> & { label: string }) {
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  return (
    <div className="w-full">
      <Button ref={button} look="quiet" className="-ml-6" aria-expanded={open} onClick={() => setOpen(!open)}>
        {label}
      </Button>
      {open && <PersonForm {...form} onDone={close} />}
    </div>
  );
}
