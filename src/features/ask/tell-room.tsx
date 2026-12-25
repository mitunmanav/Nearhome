"use client";

import { useEffect, useState, type ComponentProps } from "react";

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
  ownPhone: boolean;
  /** The grandparent's own call line. Nothing for a parent looking in, or when calls are off. */
  call: CallProps | null;
  openLine?: Line["openLine"];
};

/** A call and waiting questions on top, recording below. Both go quiet while the microphone is on. */
export function TellRoom({ questions, ownPhone, call, openLine, ...tell }: Props) {
  const [recording, setRecording] = useState(false);
  const line = useRoom(call && { ...call, ...(openLine && { openLine }) });
  const room = line?.room;
  useEffect(() => room?.recording(recording), [room, recording]);

  return (
    <>
      {line && call && <Incoming {...line} call={call} />}
      <Questions
        tellerId={tell.teller.id}
        language={tell.teller.language}
        waiting={questions}
        ownPhone={ownPhone}
        quiet={recording || (line !== null && inCall(line.view))}
        call={room && call ? { label: callWords(call).text.call(call.name), start: room.call } : undefined}
      />
      <Tell {...tell} onRecording={setRecording} />
    </>
  );
}
