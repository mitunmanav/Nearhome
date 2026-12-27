"use client";

import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { startTransition, useActionState, useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { languages } from "@/lib/languages";
import { Button } from "@/ui/button";
import { Field, Select } from "@/ui/field";
import { Problem } from "@/ui/layout";
import { createFamily } from "./actions";
import { enterAsGuest } from "./guest";
import { SayNames } from "./say-names";
import type { SpokenNames } from "./spoken";

const commonNames = ["Nani", "Dadi", "Nana", "Dada", "Paati", "Thatha", "Ammamma", "Thakuma"];

const empty = { parent: "", child: "", elder: "", calledAs: "", language: "" };

const entryProblems: Record<string, string> = {
  over_request_rate_limit: "Too many families were started from here. Wait a little, then try again.",
};

/** What to show when entering as a guest fails. */
export const entryProblem = (code: string) => entryProblems[code] ?? "It didn't work. Check the internet, then try again.";

/** Enters as a guest first, then makes the family. A failed entry leaves every field as it is. */
export async function startFamily(enter: () => Promise<string | null>, save: (before: string, form: FormData) => Promise<string>, before: string, form: FormData) {
  const code = await enter();
  if (code) return entryProblem(code);
  try {
    return await save(before, form);
  } catch (error) {
    // Going to the new family arrives as an error too.
    unstable_rethrow(error);
    return entryProblem("network");
  }
}

/** Three people to begin with: the parent, one child and one grandparent. */
export function FamilyForm({ say }: { say?: React.ComponentProps<typeof SayNames>["ask"] }) {
  const [problem, action, busy] = useActionState(startFamily.bind(null, enterAsGuest, createFamily), "");
  const [values, setValues] = useState(empty);
  const once = useRef(false);

  useEffect(() => {
    if (!busy) once.current = false;
  }, [busy]);

  const field = (name: keyof typeof empty) => ({
    name,
    value: values[name],
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setValues((old) => ({ ...old, [name]: event.target.value })),
  });
  // What wasn't heard leaves its field as it is.
  const fill = useCallback((names: SpokenNames) => setValues((old) => ({ ...old, ...Object.fromEntries(Object.entries(names).filter(([, value]) => value !== null)) })), []);

  // A plain form action would clear every field after a problem. This keeps them.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || once.current) return;
    once.current = true;
    const form = new FormData(event.currentTarget);
    startTransition(() => action(form));
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <div>
        <h1 className="text-4xl md:text-5xl">Who is in your family?</h1>
        <p className="mt-2 text-soft">No email and no password. First names are enough.</p>
        <p className="text-soft">This is for a parent or guardian.</p>
      </div>
      <SayNames onNames={fill} ask={say} />
      <Field label="Your name" {...field("parent")} autoComplete="given-name" maxLength={40} required />
      <Field label="Your child's name" {...field("child")} autoComplete="off" maxLength={40} required />
      <Field label="Grandparent's name" {...field("elder")} autoComplete="off" maxLength={40} required />
      <div>
        <Field
          label="What does your child call them?"
          {...field("calledAs")}
          autoComplete="off"
          maxLength={40}
          required
        />
        <div className="mt-3 flex flex-wrap gap-2">
          {commonNames.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={values.calledAs === name}
              onClick={() => setValues((old) => ({ ...old, calledAs: name }))}
              className="min-h-11 rounded-full border-2 border-line bg-sheet px-4 font-medium transition-colors aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-sheet"
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <Select label="Which language do they tell stories in?" {...field("language")} required>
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
      <p className="text-sm text-soft">
        Only looking?{" "}
        <Link href="/" className="font-semibold text-leaf underline underline-offset-4">
          Open the sample family
        </Link>
      </p>
    </form>
  );
}
