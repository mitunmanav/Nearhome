"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { htmlLang } from "@/lib/languages";
import type { Story } from "@/lib/supabase/types";
import { clothLook } from "@/ui/art/cloth";
import { Hoop } from "@/ui/art/hoop";
import { clothOf, Place, placeFor } from "@/ui/art/places";
import { Button, ButtonLink } from "@/ui/button";
import { Problem, Waiting } from "@/ui/layout";
import { letIn, renameStory, retryStory, setStopPoint, skipCards, takeOut } from "./actions";
import { sendBedtimeCopy } from "./bedtime-copy";
import { CardTexts, WordTexts, type ReviewCard, type ReviewWord } from "./card-texts";
import type { CheckState } from "./check";
import { isWorking, reasonFor } from "./status";
import { StopPicker } from "./stop-picker";
import { StoryCheck } from "./story-check";
import { useProgress } from "./use-progress";

type Props = {
  story: Pick<Story, "id" | "family_id" | "status" | "error_code" | "approved_at" | "title" | "language" | "duration_seconds" | "stop_at_seconds">;
  cards: ReviewCard[];
  words: ReviewWord[];
  transcript: string | null;
  url: string | null;
  childName: string;
  tellerName: string;
  check: CheckState;
};

/** Where a parent hears a story first, checks it, and lets it into the child's room. */
export function Review({ story, cards, words, transcript, url, childName, tellerName, check }: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [copying, setCopying] = useState(false);
  const [problem, setProblem] = useState("");
  const working = isWorking(story);
  useProgress(story.id, working);

  const run = (action: () => Promise<string | undefined>) =>
    start(async () => {
      const failed = await action().catch(() => "That didn't go through. Check the internet, then try again.");
      setProblem(failed ?? "");
      // Shows how things really are, and brings a fresh sound address if this page was open for long.
      if (failed) router.refresh();
    });
  const reason = reasonFor(story.error_code);
  const isReady = story.status === "ready";
  const { lang, dir } = htmlLang(story.language);

  /** Makes the child's copy, then lets it in. If anything breaks before the last step, the story stays as it was. */
  const bringIn = (stopAt: number, how: "approve" | "move") => {
    if (!url) return;
    setCopying(true);
    setProblem("");
    run(async () => {
      try {
        return await letIn(story.id, stopAt, await sendBedtimeCopy(story, url, stopAt), how);
      } catch {
        return "The bedtime copy wasn't saved. Check your internet, then try again.";
      } finally {
        setCopying(false);
      }
    });
  };

  const pick = (seconds: number) => {
    if (story.approved_at) return bringIn(seconds, "move");
    run(() => (isReady ? setStopPoint(story.id, seconds) : skipCards(story.id, seconds)));
  };

  const hasText = cards.length > 0 || words.length > 0 || transcript !== null;
  const place = placeFor(story.id);
  const title = story.title?.trim() || `A story from ${tellerName}`;

  return (
    // On a laptop the voice and the yes stay in view beside what the computer wrote. On a tablet
    // the voice stands beside the yes, and the cards lie two by two below.
    <div className={`grid items-start gap-x-12 gap-y-9 ${hasText ? "lg:grid-cols-2" : "max-w-3xl"}`}>
      <div className="flex min-w-0 flex-col gap-5 md:max-lg:grid md:max-lg:grid-cols-2 md:max-lg:items-start lg:[@media(min-height:52rem)]:sticky lg:[@media(min-height:52rem)]:top-6">
        <header className={`stitched flex items-center gap-4 rounded-3xl p-5 text-day md:col-span-2 md:gap-7 md:p-7 ${clothLook[clothOf(place)]}`}>
          <Hoop dark className="w-20 md:w-36">
            <Place name={place} />
          </Hoop>
          <div className="min-w-0">
            <h1 className={`wrap-anywhere ${title.length > 40 ? "text-[1.35rem] md:text-3xl" : "text-[1.35rem] min-[375px]:text-3xl md:text-4xl xl:text-5xl"}`}>{title}</h1>
            {isReady && (
              <Button
                look="quiet"
                className="-ml-3 text-day! hover:text-sheet"
                disabled={busy}
                onClick={() => {
                  const name = window.prompt("Name this story", story.title ?? "");
                  if (name) run(() => renameStory(story.id, name));
                }}
              >
                Change name
              </Button>
            )}
          </div>
        </header>

        <StopPicker
          url={url}
          seconds={story.duration_seconds ?? 0}
          stopAt={story.stop_at_seconds}
          busy={busy || working}
          onPick={pick}
        />

        {working && (
          <section aria-live="polite" className="rounded-3xl bg-sheet p-5">
            <h2 className="mb-3 text-2xl">Making the cards</h2>
            <Waiting label="Making the cards" className="h-28" />
            <p className="mt-3 text-soft">You can close this page. The work goes on without it.</p>
          </section>
        )}

        {reason && (
          <section className="rounded-3xl bg-blush p-5">
            <p className="font-semibold">{reason}</p>
            <p className="mt-1 text-soft">You can also use this story without cards. Mark above where bedtime stops.</p>
            <Button look="plain" className="mt-4" disabled={busy} onClick={() => run(() => retryStory(story.id))}>
              Try the cards again
            </Button>
          </section>
        )}

        {copying && (
          <section aria-live="polite" className="rounded-3xl bg-sky p-5">
            <p className="font-semibold">Making {childName}&apos;s copy, without the ending.</p>
            <p className="mt-1 text-soft">Keep this page open. A long story can take a minute.</p>
          </section>
        )}

        {problem && <Problem>{problem}</Problem>}

        {isReady && story.stop_at_seconds !== null && <StoryCheck storyId={story.id} stopAt={story.stop_at_seconds} check={check} childName={childName} />}

        {isReady && (
          <section className={`rounded-3xl p-5 md:p-6 ${story.approved_at ? "bg-leaf text-sheet" : "bg-mint"}`}>
            <h2 className="text-2xl">{story.approved_at ? `In ${childName}'s room` : `Ready for ${childName}?`}</h2>
            <p className="mt-1 mb-4">
              {story.approved_at ? "It plays at bedtime and stops before the ending." : `${childName} can't see this story until you say yes.`}
            </p>
            {story.approved_at ? (
              <div className="flex flex-wrap gap-2">
                <ButtonLink href={`/kid/stories/${story.id}`}>See it as {childName}</ButtonLink>
                <Button look="quiet" className="text-sheet! hover:text-day" disabled={busy} onClick={() => run(() => takeOut(story.id))}>
                  Take it out
                </Button>
              </div>
            ) : (
              <Button
                className="w-full"
                disabled={busy || !url || !story.stop_at_seconds}
                onClick={() => story.stop_at_seconds && bringIn(story.stop_at_seconds, "approve")}
              >
                {copying ? "One moment" : `Yes, ${childName} can hear it`}
              </Button>
            )}
          </section>
        )}
      </div>

      {hasText && (
        <div className="flex min-w-0 flex-col gap-8">
          {cards.length > 0 && <CardTexts cards={cards} language={story.language} stopAt={story.stop_at_seconds} tellerName={tellerName} />}
          {words.length > 0 && <WordTexts words={words} language={story.language} />}

          {transcript && (
            <details className="border-t-2 border-line pt-4">
              <summary className="min-h-11 cursor-pointer font-semibold">Everything {tellerName} said</summary>
              <p lang={lang} dir={dir} className="mt-2 text-soft">
                {transcript}
              </p>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
