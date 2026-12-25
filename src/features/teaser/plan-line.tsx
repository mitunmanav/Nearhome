"use client";

import { elderText } from "@/features/story/elder-text";
import { PhoneMark } from "@/features/call/call-screen";

import { whenText } from "./times";
import { useZone } from "./use-zone";

type Props = { language: string; plans: { id: string; callAt: string; caller: string }[] };

/** "Priya will call: Today, 8:00 PM", on the grandparent's screen, in the time of their own phone. */
export function PlanLine({ language, plans }: Props) {
  const zone = useZone();
  const { text, lang } = elderText(language);
  if (!plans.length) return null;
  return (
    <ul lang={lang} className="mb-5 grid gap-2 short:mb-3">
      {plans.slice(0, 2).map((plan) => (
        <li key={plan.id} className="flex items-center gap-3 rounded-3xl bg-mint px-4 py-3 text-lg leading-snug font-semibold wrap-anywhere md:px-5 md:text-xl">
          <PhoneMark size="size-6" />
          {/* Until the phone says its own time zone, the line keeps its place. */}
          <span className={zone ? "" : "invisible"}>
            {text.teaser.plan(plan.caller, zone ? whenText(new Date(plan.callAt), { lang: language, zone, words: text.teaser }) : "…")}
          </span>
        </li>
      ))}
    </ul>
  );
}
