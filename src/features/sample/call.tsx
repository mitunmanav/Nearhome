import type { ReactNode } from "react";

import { CallUs } from "@/features/phone/call-us";

import { AfterPractice } from "./after-practice";
import { CallRoom } from "./call-room";
import { PracticeCall } from "./practice";
import { AskQuestions, type Question } from "./questions";

export type SampleCallProps = {
  teller: string;
  child: string;
  language: string;
  title: string;
  questions: Question[];
  face: ReactNode;
  ring: string;
  draw: string;
  /** The number of the phone helper, for the one story she knows. */
  helper?: string | null;
};

/** The call step of the sample stories: the crow's, and each of the others with its own teller. */
export function SampleCall({ teller, child, language, title, questions, face, ring, draw, helper }: SampleCallProps) {
  // Only whether practice is set up crosses to the browser, never a setting's value.
  const practice = Boolean(
    process.env.SARVAM_AGENTS_KEY && process.env.SARVAM_AGENTS_ORG && process.env.SARVAM_AGENTS_WORKSPACE && process.env.SARVAM_AGENTS_APP,
  );
  return (
    <CallRoom
      teller={teller}
      child={child}
      face={face}
      ring={ring}
      draw={draw}
      helper={helper && <CallUs number={helper} />}
      practice={practice && <PracticeCall enabled language={language} title={title} teller={teller} questions={questions} ways={<AfterPractice ring={ring} draw={draw} />} />}
      help={<AskQuestions teller={teller} language={language} questions={questions} />}
    />
  );
}
