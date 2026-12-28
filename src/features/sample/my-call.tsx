"use client";

import { useCallback } from "react";

import { NaniPicture } from "@/ui/art/scenes";
import { Button } from "@/ui/button";
import { Problem, Waiting } from "@/ui/layout";

import { AfterPractice } from "./after-practice";
import { CallRoom } from "./call-room";
import { SampleFrame } from "./frame";
import { child } from "./sample";
import { NoStory } from "./my-states";
import { keepQuestions, useMyStory, type MyStory } from "./my-story";
import { PracticeCall, practiceHint } from "./practice";
import { practiceLanguageName } from "./practice-plan";
import { AskQuestions, useVisitorQuestions, type Question } from "./questions";
import { storyPictures } from "./story-picture";
import { SampleWayOn } from "./way-on";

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
  const mayPractise = practiceShown(practice, mine.story.language, shown) || (ready && askShown);
  const ring = "/demo/ring?mine";
  const draw = "/demo/mine/draw";

  const help = questions ? (
    <AskQuestions teller={teller} language={mine.story.language} questions={questions.questions} />
  ) : askShown ? (
    <section aria-labelledby="what-to-ask" className="flex min-w-0 flex-col items-start gap-3 rounded-3xl bg-sheet p-5 text-ink md:p-7 short:p-3">
      <h2 id="what-to-ask" className="text-lg wrap-anywhere md:text-xl short:text-base">
        What will you ask {teller}?
      </h2>
      <p className="max-w-[48ch] text-soft">
        Sarvam&apos;s helper reads your story&apos;s text and the name {teller}, and suggests three questions.
      </p>
      <Button look="plain" onClick={() => void request()} disabled={busy}>
        {busy ? "Asking for questions" : "What can I ask?"}
      </Button>
      {busy && (
        <p role="status" className="text-sm text-soft">
          Asking Sarvam&apos;s helper. This can take a minute.
        </p>
      )}
      {problem && (
        <>
          <Problem>{problem}</Problem>
          <SampleWayOn />
        </>
      )}
    </section>
  ) : null;

  return (
    <SampleFrame step="The call" mine>
      <CallRoom
        teller={teller}
        // Nani's sample recording was told by nobody's real grandparent.
        child={mine.sampleVoice ? child : undefined}
        face={mine.sampleVoice ? <NaniPicture /> : pictures[0]}
        ring={ring}
        draw={draw}
        practice={
          mayPractise && (
            <PracticeCall
              enabled
              language={mine.story.language}
              title={mine.story.title}
              teller={teller}
              questions={shown}
              ways={<AfterPractice ring={ring} draw={draw} />}
              hint={shown.length ? undefined : `${practiceHint} First Sarvam reads your story for three questions.`}
              prepare={request}
              waiting={busy}
            />
          )
        }
        help={help}
      />
    </SampleFrame>
  );
}
