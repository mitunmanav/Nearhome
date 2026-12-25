"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";

import { languages } from "@/lib/languages";
import { Button } from "@/ui/button";
import { Field, Select } from "@/ui/field";
import { Problem } from "@/ui/layout";
import { createFamily } from "./actions";

const commonNames = ["Nani", "Dadi", "Nana", "Dada", "Paati", "Thatha", "Ammamma", "Thakuma"];

/** Three people to begin with: the parent, one child and one grandparent. */
export function FamilyForm() {
  const [problem, action, busy] = useActionState(createFamily, "");
  const [calledAs, setCalledAs] = useState("");

  // A plain form action would clear every field after a problem. This keeps them.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => action(form));
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div>
        <h1 className="text-4xl">Who is in your family?</h1>
        <p className="mt-2 text-soft">Three people to begin with. First names are enough.</p>
      </div>
      <Field label="Your name" name="parent" autoComplete="given-name" maxLength={40} required />
      <Field label="Your child's name" name="child" autoComplete="off" maxLength={40} required />
      <Field label="Grandparent's name" name="elder" autoComplete="off" maxLength={40} required />
      <div>
        <Field
          label="What does your child call them?"
          name="calledAs"
          autoComplete="off"
          maxLength={40}
          value={calledAs}
          onChange={(event) => setCalledAs(event.target.value)}
          required
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {commonNames.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={calledAs === name}
              onClick={() => setCalledAs(name)}
              className="min-h-11 rounded-full border-2 border-line bg-sheet px-4 font-medium transition-colors aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-sheet"
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <Select label="Which language do they tell stories in?" name="language" defaultValue="" required>
        <option value="" disabled>
          Pick a language
        </option>
        {languages.map((l) => (
          <option key={l.code} value={l.code}>
            {l.english === l.native ? l.english : `${l.english}, ${l.native}`}
          </option>
        ))}
      </Select>
      {problem && <Problem>{problem}</Problem>}
      <Button type="submit" disabled={busy}>
        {busy ? "Setting up" : "Make our family"}
      </Button>
    </form>
  );
}
