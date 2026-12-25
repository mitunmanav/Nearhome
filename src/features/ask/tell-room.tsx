"use client";

import { useState, type ComponentProps } from "react";

import { Tell } from "@/features/record/tell";

import type { Question } from "./question";
import { Questions } from "./questions";

type Props = ComponentProps<typeof Tell> & { questions: Question[]; ownPhone: boolean };

/** Waiting questions on top, recording below. The questions go quiet while the microphone is on. */
export function TellRoom({ questions, ownPhone, ...tell }: Props) {
  const [recording, setRecording] = useState(false);
  return (
    <>
      <Questions tellerId={tell.teller.id} language={tell.teller.language} waiting={questions} ownPhone={ownPhone} quiet={recording} />
      <Tell {...tell} onRecording={setRecording} />
    </>
  );
}
