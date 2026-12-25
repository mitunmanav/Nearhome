"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { htmlLang } from "@/lib/languages";
import type { Card, Story, Word } from "@/lib/supabase/types";
import { Button, ButtonLink } from "@/ui/button";
import { Problem, Waiting } from "@/ui/layout";
import { letIn, renameStory, retryStory, setStopPoint, skipCards, takeOut } from "./actions";
import { sendBedtimeCopy } from "./bedtime-copy";
import { isWorking, reasonFor } from "./status";
import { StopPicker } from "./stop-picker";

type Props = {
  story: Pick<Story, "id" | "family_id" | "status" | "error_code" | "approved_at" | "title" | "language" | "duration_seconds" | "stop_at_seconds">;
  cards: Pick<Card, "position" | "text_original" | "text_english">[];
  words: Pick<Word, "position" | "word" | "romanised" | "meaning">[];
  transcript: string | null;
  url: string | null;
  childName: string;
  tellerName: string;
};

/** Where a parent hears a story first, checks it, and lets it into the child's room. */
export function Review({ story, cards, words, transcript, url, childName, tellerName }: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [copying, setCopying] = useState(false);
  const [problem, setProblem] = useState("");
  const working = isWorking(story);
  useProgress(story.id, working);

  const run = (action: () => Promise<string | undefined>) =>
    start(async () => {
      const failed = await action();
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

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="text-4xl">{story.title ?? `A story from ${tellerName}`}</h1>
        {isReady && (
          <Button
            look="quiet"
            className="-ml-3"
            disabled={busy}
            onClick={() => {
              const title = window.prompt("Name this story", story.title ?? "");
              if (title) run(() => renameStory(story.id, title));
            }}
          >
            Change name
          </Button>
        )}
      </header>

      <StopPicker
        url={url}
        seconds={story.duration_seconds ?? 0}
        stopAt={story.stop_at_seconds}
        busy={busy || working}
        onPick={pick}
      />

      {working && (
        <section aria-live="polite">
          <h2 className="mb-3 text-2xl">Making the cards</h2>
          <Waiting label="Making the cards" className="h-28" />
          <p className="mt-3 text-soft">You can close this page. The work goes on without it.</p>
        </section>
      )}

      {reason && (
        <section className="rounded-3xl border-2 border-line p-5">
          <p className="font-semibold">{reason}</p>
          <p className="mt-1 text-soft">You can also use this story without cards. Mark above where bedtime stops.</p>
          <Button look="plain" className="mt-4" disabled={busy} onClick={() => run(() => retryStory(story.id))}>
            Try the cards again
          </Button>
        </section>
      )}

      {copying && (
        <section aria-live="polite" className="rounded-3xl border-2 border-line p-5">
          <p className="font-semibold">Making {childName}&apos;s copy, without the ending.</p>
          <p className="mt-1 text-soft">Keep this page open. A long story can take a minute.</p>
        </section>
      )}

      {problem && <Problem>{problem}</Problem>}

      {isReady && (
        <section className={`rounded-3xl p-5 ${story.approved_at ? "bg-leaf text-sheet" : "bg-sheet"}`}>
          <h2 className="text-2xl">{story.approved_at ? `In ${childName}'s room` : `Ready for ${childName}?`}</h2>
          <p className="mt-1 mb-4">
            {story.approved_at ? "It plays at bedtime and stops before the ending." : `${childName} can't see this story until you say yes.`}
          </p>
          {story.approved_at ? (
            <div className="flex flex-wrap gap-2">
              <ButtonLink href={`/kid/stories/${story.id}`}>See it as {childName}</ButtonLink>
              <Button look="quiet" className="text-sheet hover:text-day" disabled={busy} onClick={() => run(() => takeOut(story.id))}>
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

      {cards.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl">Cards</h2>
          <ol className="flex flex-col gap-3">
            {cards.map((card) => (
              <li key={card.position} className="rounded-2xl bg-sheet px-5 py-4">
                <p>{card.text_english}</p>
                <p lang={lang} dir={dir} className="mt-1 text-soft">
                  {card.text_original}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {words.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl">Words to learn</h2>
          <ul className="flex flex-wrap gap-3">
            {words.map((word) => (
              <li key={word.position} className="rounded-2xl bg-sheet px-5 py-3">
                <span lang={lang} className="block text-xl font-semibold">
                  {word.word}
                </span>
                <span className="text-soft">
                  {word.romanised && `${word.romanised}, `}
                  {word.meaning}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {transcript && (
        <details className="border-t-2 border-line pt-4">
          <summary className="min-h-11 cursor-pointer font-semibold">Everything {tellerName} said</summary>
          <p lang={lang} dir={dir} className="mt-2 text-soft">
            {transcript}
          </p>
        </details>
      )}
    </div>
  );
}

/** While cards are being made: keep the page fresh, and restart the work if a server stopped halfway. */
function useProgress(storyId: string, working: boolean) {
  const router = useRouter();

  useEffect(() => {
    if (!working) return;
    const push = () => void fetch(`/api/stories/${storyId}/work`, { method: "POST" }).catch(() => undefined);
    push();
    const look = setInterval(() => document.visibilityState === "visible" && router.refresh(), 4_000);
    const again = setInterval(push, 60_000);
    return () => {
      clearInterval(look);
      clearInterval(again);
    };
  }, [storyId, working, router]);
}
