"use client";

import { useEffect, useState, type ComponentProps } from "react";

import type { NewestDrawing } from "@/features/book/book-story";
import { NewDrawing } from "@/features/book/new-drawing";
import type { CallProps } from "@/features/call/call-props";
import { callWords } from "@/features/call/call-screen";
import { Incoming } from "@/features/call/incoming";
import { inCall } from "@/features/call/steps";
import { useRoom, type Line } from "@/features/call/use-room";
import { Tell } from "@/features/record/tell";

import type { Question } from "./question";
import { Questions } from "./questions";

type Props = Omit<ComponentProps<typeof Tell>, "onRecording"> & {
  questions: Question[];
  /** A new drawing for one of their stories. */
  drawing: NewestDrawing | null;
  ownPhone: boolean;
  /** The grandparent's own call line. Nothing for a parent looking in, or when calls are off. */
  call: CallProps | null;
  openLine?: Line["openLine"];
};

/** A call, waiting questions and a new drawing on top, recording below. All go quiet while the microphone is on. */
export function TellRoom({ questions, drawing, ownPhone, call, openLine, ...tell }: Props) {
  const [recording, setRecording] = useState(false);
  const line = useRoom(call && { ...call, ...(openLine && { openLine }) });
  const room = line?.room;
  useEffect(() => room?.recording(recording), [room, recording]);

  const quiet = recording || (line !== null && inCall(line.view));

  return (
    <>
      {line && call && <Incoming {...line} call={call} />}
      <Questions
        tellerId={tell.teller.id}
        language={tell.teller.language}
        waiting={questions}
        ownPhone={ownPhone}
        quiet={quiet}
        call={room && call ? { label: callWords(call).text.call(call.name), start: room.call } : undefined}
      />
      {ownPhone && <NewDrawing childName={tell.childName} language={tell.teller.language} newest={drawing} quiet={quiet} />}
      <Tell {...tell} onRecording={setRecording} />
    </>
  );
}
