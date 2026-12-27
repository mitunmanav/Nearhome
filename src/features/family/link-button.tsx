"use client";

import { useState, useTransition } from "react";

import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";
import { makeLink } from "./actions";

type Props = { memberId: string; message: string; label: string; warning?: string };

/**
 * Two taps on purpose. Phones only open the share sheet straight after a tap,
 * and the link takes a moment to make.
 */
export function LinkButton({ memberId, message, label, warning }: Props) {
  const [url, setUrl] = useState("");
  const [problem, setProblem] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();

  const make = () => {
    if (warning && !window.confirm(warning)) return;
    start(async () => {
      const result = await makeLink(memberId).catch(() => ({ problem: "The link wasn't made. Check the internet, then try again." }));
      if ("problem" in result) return setProblem(result.problem);
      setProblem("");
      setUrl(new URL(result.path, window.location.origin).href);
    });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setProblem("");
      setCopied(true);
    } catch {
      setProblem("This browser didn't copy it. Send it on WhatsApp instead.");
    }
  };

  if (!url) {
    return (
      <div className="flex flex-col items-start gap-2">
        <Button look="plain" onClick={make} disabled={busy}>
          {busy ? "Making the link" : label}
        </Button>
        {problem && <Problem>{problem}</Problem>}
      </div>
    );
  }

  return (
    <div className="animate-arrive">
      <div className="flex flex-wrap items-center gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`${message} ${url}`)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-13 items-center rounded-full bg-leaf px-6 font-semibold text-sheet no-underline transition-transform active:scale-[0.97]"
        >
          Send on WhatsApp
        </a>
        <Button look="quiet" onClick={copy}>
          {copied ? "Copied" : "Copy link"}
        </Button>
      </div>
      <p className="mt-2 text-sm text-soft">Works for 7 days and opens on one phone only. Send it to nobody else.</p>
      {problem && <Problem>{problem}</Problem>}
    </div>
  );
}
