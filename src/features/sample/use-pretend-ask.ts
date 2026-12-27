"use client";

import { useState } from "react";

import type { AskProps } from "@/features/ask/ask";
import type { Asked } from "@/features/ask/question";

/** "Ask Nani" for the sample. It looks like the real one, but nothing is sent and nobody is rung. */
export function usePretendAsk(language: string, call = "/demo/call"): AskProps {
  const [asked, setAsked] = useState<Asked>("no");
  return {
    asked,
    pretend: true,
    aloud: { language },
    nudge: "",
    call,
    send: async () => {
      setAsked("waiting");
      return true;
    },
  };
}
