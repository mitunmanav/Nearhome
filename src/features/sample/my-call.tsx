"use client";

import { useCallback } from "react";

import { Hoop } from "@/ui/art/hoop";
import { ButtonLink, Button } from "@/ui/button";
import { Waiting } from "@/ui/layout";

import { SampleFrame } from "./frame";
import { NoStory } from "./my-states";
import { keepQuestions, useMyStory, type MyStory } from "./my-story";
import { PracticeCall } from "./practice";
import { practiceLanguageName } from "./practice-plan";
import { AskQuestions, useVisitorQuestions, type Question } from "./questions";
import { storyPictures } from "./story-picture";

/** Practice needs the page's setting and a language Voice Agents speaks. */
export const practiceReady = (practice: boolean, language: string) => practice && Boolean(practiceLanguageName(language));

/** Practice also waits for the story's questions. */
export const practiceShown = (practice: boolean, language: string, questions: Question[]) => practiceReady(practice, language) && questions.length > 0;

/** The call step for the visitor's own story. It explains the call and rings no phone itself. */
export function MyCall({ practice = false, questionsEnabled = false }: { practice?: boolean; questionsEnabled?: boolean }) {
  const mine = useMyStory();

  if (mine === undefined) {
    return (
      <SampleFrame step="The call" mine>
        <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
        <div data-night className="flex flex-1 items-center justify-center text-day">
          <Waiting label="Looking for your story" className="size-48 rounded-full bg-day/15" />
        </div>
      </SampleFrame>
    );
  }
  if (mine === null) {
    return (
      <SampleFrame step="The call" mine>
        <NoStory />
      </SampleFrame>
    );
  }
  return <MyStoryCall key={mine.key} mine={mine} practice={practice} questionsEnabled={questionsEnabled} />;
}

function MyStoryCall({ mine, practice, questionsEnabled }: { mine: MyStory; practice: boolean; questionsEnabled: boolean }) {
  const { pictures } = storyPictures(mine.story);
  const teller = mine.story.teller;
  const save = useCallback((answer: Parameters<typeof keepQuestions>[1]) => keepQuestions(mine.key, answer), [mine.key]);
  const { questions, busy, problem, request } = useVisitorQuestions({
    story: mine.story,
    signature: mine.signature,
    kept: mine.questions,
    save,
  });
  const shown: Question[] = questions?.questions ?? [];
  const askShown = questionsEnabled && Boolean(mine.signature) && !questions;
  const ready = practiceReady(practice, mine.story.language);
  const showPractice = practiceShown(practice, mine.story.language, shown);

  const callButtons = (look: "main" | "plain") => (
    <div className="mt-1 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
      <ButtonLink
        href="/demo/ring?mine"
        look={look}
        className="min-h-13 px-7 text-lg short:min-h-12 short:text-base"
      >
        Call on a second phone
      </ButtonLink>
      <ButtonLink href="/demo/mine/draw" look="light" className="min-h-13 px-7 text-lg short:min-h-12 short:text-base">
        I&apos;m alone, draw the ending
      </ButtonLink>
    </div>
  );

  const ways = (
    <div className="flex flex-col gap-2">
      <p className="max-w-[52ch] text-sm text-day/80">
        No AI joins the real call between two phones, and nothing is recorded.{showPractice ? " This is about the real call, not the practice." : ""}
      </p>
      {callButtons(askShown || showPractice ? "plain" : "main")}
      <p className="text-sm text-day/80">No phone is rung from this page itself. We don&apos;t tell the ending either. Your drawing stays in this browser.</p>
    </div>
  );

  return (
    <SampleFrame step="The call" mine>
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
      <div data-night className="flex flex-1 flex-col gap-4 text-day md:gap-5 short:gap-2">
        <div className="flex items-center gap-4 md:gap-6 short:gap-3">
          <Hoop dark className="w-20 shrink-0 sm:w-24 md:w-36 short:w-16">
            {pictures[0]}
          </Hoop>
          <div className="min-w-0 max-w-[44ch]">
            <h1 className="text-[2rem] leading-[1.05] md:text-5xl lg:text-[3.2rem] short:text-2xl">Only {teller} knows the ending.</h1>
            <p className="mt-2 text-sm text-day/85 md:text-base short:mt-1 short:text-sm">
              In a real family this rings the grandparent&apos;s phone. {teller} tells the ending, and nobody else listens.
            </p>
          </div>
        </div>

        {questions ? (
          <AskQuestions teller={teller} language={mine.story.language} questions={questions.questions} />
        ) : questionsEnabled && mine.signature ? (
          <div className="flex flex-col items-start gap-2">
            <p className="max-w-[48ch] text-sm text-day/80">
              Sarvam&apos;s helper reads your story&apos;s text and the name {teller}, and suggests three questions.{ready ? " Then you can practise the call." : ""}
            </p>
            <Button onClick={() => void request()} disabled={busy} className="min-h-13 px-6 text-lg">
              {busy ? "Asking for questions" : "What can I ask?"}
            </Button>
            {busy && (
              <p role="status" className="text-sm text-day/80">
                Asking Sarvam&apos;s helper. This can take a minute.
              </p>
            )}
            {problem && (
              <p role="alert" className="rounded-2xl bg-alarm/15 px-4 py-3 font-medium text-day">
                {problem}
              </p>
            )}
          </div>
        ) : null}

        <PracticeCall enabled={showPractice} language={mine.story.language} title={mine.story.title} teller={teller} questions={shown} ways={callButtons("main")} look={askShown ? "plain" : "main"} />

        {ways}
      </div>
    </SampleFrame>
  );
}
