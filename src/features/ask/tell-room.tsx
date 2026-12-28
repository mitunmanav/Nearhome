"use client";

import { useEffect, useState, type ComponentProps } from "react";

import type { NewestDrawing } from "@/features/book/book-story";
import { NewDrawing } from "@/features/book/new-drawing";
import type { CallProps } from "@/features/call/call-props";
import { callWords, PhoneMark } from "@/features/call/call-screen";
import { Incoming } from "@/features/call/incoming";
import { inCall } from "@/features/call/steps";
import { useRoom, type Line } from "@/features/call/use-room";
import { WaitingRecipes } from "@/features/recipe/waiting";
import { Tell } from "@/features/record/tell";

import type { Question } from "./question";
import { Questions } from "./questions";

type Props = Omit<ComponentProps<typeof Tell>, "onRecording" | "hold"> & {
  questions: Question[];
  /** A new drawing for one of their stories. */
  drawing: NewestDrawing | null;
  ownPhone: boolean;
  /** The grandparent's own call line. Nothing for a parent looking in, or when calls are off. */
  call: CallProps | null;
  openLine?: Line["openLine"];
};

/** The grandparent can call too, at any time, not only while a question waits. It stands under the record button, which keeps the first place. */
function CallTheChild({ call, start }: { call: CallProps; start: () => void }) {
  const { text, lang } = callWords(call);
  return (
    <button
      type="button"
      lang={lang}
      onClick={start}
      className="mx-auto mt-8 flex w-full max-w-3xl items-center gap-4 rounded-3xl border-2 border-leaf bg-sheet p-4 text-left transition-transform duration-150 ease-settle active:scale-[0.98] md:mt-12 md:gap-6 md:p-6"
    >
      <span className="grid size-16 shrink-0 place-items-center rounded-full bg-leaf text-sheet md:size-20">
        <PhoneMark />
      </span>
      <span className="min-w-0">
        <span className="block text-2xl leading-tight font-semibold wrap-anywhere md:text-3xl">{text.call(call.name)}</span>
        <span className="mt-1 block text-soft md:text-lg">{text.how}</span>
      </span>
    </button>
  );
}

/** A call, waiting questions and a new drawing on top, recording below. All go quiet while the microphone is on. */
export function TellRoom({ questions, drawing, ownPhone, call, openLine, ...tell }: Props) {
  const [recording, setRecording] = useState(false);
  const line = useRoom(call && { ...call, ...(openLine && { openLine }) });
  const room = line?.room;
  useEffect(() => room?.recording(recording), [room, recording]);

  const calling = line !== null && inCall(line.view);
  const quiet = recording || calling;

  return (
    <>
      {line && call && <Incoming {...line} call={call} />}
      {/* On a wide screen they stand side by side, so that the record button stays near. */}
      <div className="gap-5 md:landscape:flex">
        <Questions
          tellerId={tell.teller.id}
          language={tell.teller.language}
          waiting={questions}
          ownPhone={ownPhone}
          quiet={quiet}
          call={room && call ? { label: callWords(call).text.call(call.name), start: room.call } : undefined}
        />
        {ownPhone && <NewDrawing language={tell.teller.language} newest={drawing} quiet={quiet} />}
      </div>
      {ownPhone && <WaitingRecipes tellerId={tell.teller.id} language={tell.teller.language} childName={tell.childName} hold={quiet} />}
      <Tell {...tell} hold={calling} onRecording={setRecording} />
      {room && call?.name && !quiet && <CallTheChild call={call} start={room.call} />}
    </>
  );
}
