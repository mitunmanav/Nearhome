"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { RecordingScreen } from "@/features/record/recording-screen";
import { Listen } from "@/features/record/listen";
import { useRecorder, type Take } from "@/features/record/use-recorder";
import { elderText } from "@/features/story/elder-text";
import { oneAtATime, useSendAgain } from "@/lib/send-again";
import { Hoop } from "@/ui/art/hoop";
import { MicMark } from "@/ui/art/marks";
import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";

import { findKept, forget, isKept, keep, type Draft } from "./kept";
import { isEnough, longestSeconds, sendTeaser } from "./send";

type Props = {
  teller: { id: string; familyId: string; language: string };
  /** The son or daughter, or both parents. */
  parentName: string;
  send?: typeof sendTeaser;
};

const shortestSeconds = 3;

/**
 * Up to 20 seconds for the grandparent's own son or daughter. The recorder, listening and sending
 * again are the story's own, with a shorter limit and no cards, check or stop point.
 */
export function RecordTeaser({ teller, parentName, send = sendTeaser }: Props) {
  const { text, lang } = elderText(teller.language);
  const t = text.teaser;
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [found, setFound] = useState(false);
  const [sending, setSending] = useState<"no" | "busy" | "failed" | "enough" | "sent">("no");
  const [tooShort, setTooShort] = useState(false);
  const draftId = useRef("");
  /** True if the phone's own storage holds this teaser. In private mode it may not. */
  const stored = useRef(false);

  const toDraft = useCallback((take: Take): Draft => ({ ...take, id: draftId.current, familyId: teller.familyId, tellerId: teller.id }), [teller.familyId, teller.id]);
  const save = useCallback((take: Take) => void keep(toDraft(take)).catch(() => undefined), [toDraft]);
  const finish = useCallback(
    (take: Take) => {
      if (take.seconds < shortestSeconds) {
        setTooShort(true);
        void forget(draftId.current).catch(() => undefined);
        return;
      }
      save(take);
      setDraft(toDraft(take));
    },
    [save, toDraft],
  );
  const recorder = useRecorder({ onSave: save, onDone: finish, longest: longestSeconds });
  const listening = recorder.state === "asking" || recorder.state === "recording";

  useEffect(() => {
    let current = true;
    findKept(teller.id)
      .then((kept) => {
        if (!kept || !current || draftId.current) return;
        draftId.current = kept.id;
        stored.current = true;
        setDraft(kept);
        setFound(true);
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [teller.id]);

  const begin = () => {
    if (draft) void forget(draft.id).catch(() => undefined);
    draftId.current = crypto.randomUUID();
    stored.current = false;
    setDraft(null);
    setFound(false);
    setTooShort(false);
    setSending("no");
    void recorder.start();
  };

  const go = async (tapped: boolean) => {
    if (!draft) return;
    const wanted = { ...draft, wanted: true };
    const ran = await oneAtATime(`teaser ${wanted.id}`, async () => {
      // Another tab was faster. Sending it once more could bring back one that was removed since.
      if (!tapped && stored.current && !(await isKept(wanted.id).catch(() => true))) return setSending("sent");
      setSending("busy");
      if (tapped) {
        setDraft(wanted);
        stored.current = await keep(wanted).then(() => true, () => false);
      }
      try {
        await send(wanted);
        await forget(wanted.id).catch(() => undefined);
        setSending("sent");
        // The list of what was sent comes from the server.
        router.refresh();
      } catch (error) {
        setSending(isEnough(error) ? "enough" : "failed");
      }
    });
    if (!ran && tapped) setSending((now) => (now === "busy" ? now : "failed"));
  };
  // After "enough for today" it waits on the phone, and goes by itself on another day.
  const waits = draft?.wanted === true && sending !== "sent" && sending !== "enough";
  useSendAgain(waits ? draft.id : null, listening, () => void go(false));

  if (recorder.state === "recording") {
    return <RecordingScreen lang={lang} seconds={longestSeconds - recorder.seconds} sound={recorder.sound} hint={t.hint} stop={t.stop} onStop={recorder.stop} />;
  }

  if (draft && sending === "sent") {
    return (
      <div lang={lang} className="animate-arrive mx-auto w-full max-w-2xl">
        <Hoop className="mb-6 w-32 md:w-44" />
        <h1 className="mb-8 text-[2.2rem] wrap-anywhere md:text-5xl">{t.sent(parentName)}</h1>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button look="plain" onClick={begin} className="sm:flex-1">
            {t.another}
          </Button>
          <Link href="/tell" className="inline-flex min-h-13 items-center justify-center rounded-full px-6 font-semibold text-leaf underline underline-offset-4 sm:flex-1">
            {t.back}
          </Link>
        </div>
      </div>
    );
  }

  if (draft) {
    return (
      <div lang={lang} className="animate-arrive mx-auto flex w-full max-w-2xl flex-col gap-4">
        {found && <h1 className="text-3xl">{draft.wanted && sending === "busy" ? t.leaving : t.kept}</h1>}
        <Listen key={draft.id} recording={draft} text={text} />
        {waits && sending !== "busy" && <Problem>{t.noSignal}</Problem>}
        {sending === "enough" && <Problem>{t.enough}</Problem>}
        <Button onClick={() => void go(true)} disabled={sending === "busy" || sending === "enough"} className="min-h-18 text-2xl wrap-anywhere">
          {sending === "busy" ? text.sending : t.send(parentName)}
        </Button>
        <Button look="quiet" onClick={begin} disabled={sending === "busy"}>
          {text.again}
        </Button>
      </div>
    );
  }

  return (
    <div lang={lang} className="grid items-center gap-y-7 md:landscape:grid-cols-2 md:landscape:gap-x-16 short:grid-cols-[minmax(0,1fr)_auto] short:gap-x-8">
      <div>
        <h1 className="text-[clamp(1.9rem,8.6vw,2.4rem)] wrap-anywhere md:text-5xl short:text-3xl">{t.link(parentName)}</h1>
        <p className="mt-3 text-xl md:mt-5 lg:text-2xl short:mt-2 short:text-lg">{t.how}</p>
      </div>
      <button type="button" onClick={begin} disabled={recorder.state === "asking"} className="group mx-auto flex w-full max-w-md flex-col items-center gap-4 rounded-3xl disabled:opacity-60 short:gap-2">
        <Hoop className="w-[min(62vw,15rem)] md:w-[min(22rem,38dvh)] short:w-[min(10rem,44dvh)]">
          <span className="grid scale-[0.86] place-items-center rounded-full bg-lamp text-[#300c43] transition-transform duration-150 ease-settle group-active:scale-[0.82]">
            <MicMark className="size-[42%]" />
          </span>
        </Hoop>
        <span className="text-2xl font-semibold wrap-anywhere lg:text-3xl short:max-w-64 short:text-xl">{t.record}</span>
      </button>
      <div className="empty:hidden md:landscape:col-start-2">
        {recorder.state === "blocked" && <Problem>{text.noMic}</Problem>}
        {tooShort && <Problem>{t.tooShort}</Problem>}
      </div>
    </div>
  );
}
