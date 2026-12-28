import Link from "next/link";
import type { ReactNode } from "react";

import { Hoop } from "@/ui/art/hoop";
import { ButtonLink } from "@/ui/button";

/** What stands on a choice: a picture, a bold line and one sentence. */
const row = "flex w-full items-center gap-4 p-3.5 text-left md:gap-5 md:p-5 short:gap-3 short:p-2.5";
const card = "rounded-3xl border-2 transition-[transform,border-color] duration-150 ease-settle";
const quietCard = `${card} border-day/35 bg-day/8 text-day hover:border-lamp`;

/** The real call is the strongest of the three. */
const firstChoice = `${row} ${card} border-lamp bg-lamp text-[#300c43] no-underline hover:-translate-y-0.5 active:scale-[0.98]`;
/** The others are a little quieter. */
export const choiceLook = `${row} ${quietCard} no-underline active:scale-[0.98]`;

export function Choice({ icon, title, text, strong = false }: { icon: ReactNode; title: string; text: string; strong?: boolean }) {
  return (
    <>
      <span aria-hidden="true" className={`grid size-13 shrink-0 place-items-center rounded-full md:size-16 low:size-11 short:size-11 ${strong ? "bg-[#300c43] text-lamp" : "bg-day/15 text-day"}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-xl leading-tight font-bold wrap-anywhere md:text-2xl short:text-lg">{title}</span>
        <span className={`mt-0.5 block text-[0.95rem] leading-snug wrap-anywhere md:text-lg md:leading-snug short:text-sm ${strong ? "" : "text-day/80"}`}>{text}</span>
      </span>
    </>
  );
}

const line = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function TwoPhones() {
  return (
    <svg viewBox="0 0 24 24" className="size-7 md:size-9">
      <rect x="2.5" y="4" width="8" height="14" rx="2" {...line} />
      <rect x="13.5" y="6" width="8" height="14" rx="2" {...line} />
    </svg>
  );
}

export function OneMicrophone() {
  return (
    <svg viewBox="0 0 24 24" className="size-7 md:size-9">
      <rect x="9" y="2.5" width="6" height="11" rx="3" {...line} />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" {...line} />
    </svg>
  );
}

function ButtonPhone() {
  return (
    <svg viewBox="0 0 24 24" className="size-7 md:size-9">
      <rect x="6" y="2" width="12" height="20" rx="2.5" {...line} />
      <path d="M9 5.5h6v4H9zM9.5 13.5h.01M12 13.5h.01M14.5 13.5h.01M9.5 17.5h.01M12 17.5h.01M14.5 17.5h.01" {...line} />
    </svg>
  );
}

type Props = {
  teller: string;
  /** Who calls in the sample. Nothing for the visitor's own story, where nobody told us. */
  child?: string;
  face: ReactNode;
  /** The real call between two phones. */
  ring: string;
  /** The practice with Asha, or nothing where it isn't set up or doesn't speak the language. */
  practice: ReactNode;
  draw: string;
  /** Small, under the choices: what to ask. */
  help: ReactNode;
  /** A number that a visitor can ring, inside the choice for a button phone. Nothing where no phone is set up. */
  helper?: ReactNode;
};

/** The call step of every story. It rings nobody by itself. Three choices say who can answer, then comes the way on. */
export function CallRoom({ teller, child, face, ring, practice, draw, help, helper }: Props) {
  // In a visitor's own story the teller can be a real grandparent.
  const who = child ? `This is a sample, so who can be ${teller}?` : `Who can take the call: ${teller}, or somebody who plays ${teller}?`;
  const near = child ? `They open ${teller}'s side on their phone. You call them, or they call you.` : `${teller} or somebody else opens the other side on their phone. You call them, or they call you.`;
  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
      <div data-night className="grid flex-1 content-center gap-x-14 gap-y-6 text-day lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start short:gap-y-3">
        {/* On its side a phone is low: the face on the left, the three choices beside it. */}
        <div className="flex min-w-0 flex-col gap-3 md:gap-5 short:grid short:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] short:content-start short:gap-x-6 short:gap-y-2">
          <div className="min-w-0 short:col-start-1">
            {/* On a laptop the hoop, the heading and the questions beside them begin on one line. */}
            <div className="flex items-center gap-4 md:gap-7 lg:items-start short:items-center short:gap-3">
              <Hoop dark className="w-24 shrink-0 md:w-40 low:w-18 short:w-16">
                {face}
              </Hoop>
              <div className="min-w-0">
                <h1 className="text-[2.4rem] leading-[1.02] wrap-anywhere md:text-6xl low:text-3xl short:text-2xl">Call {teller}</h1>
                <p className="mt-1.5 text-lg leading-snug text-day/85 md:mt-3 md:text-xl low:text-base short:mt-0 short:text-base">Only {teller} knows the ending.</p>
              </div>
            </div>
            <p id="who-can-be" className="mt-3 text-lg leading-snug font-semibold wrap-anywhere md:mt-5 md:text-2xl low:text-base short:mt-2 short:text-base">
              {who}
            </p>
          </div>

          <ul aria-labelledby="who-can-be" className="grid gap-2.5 md:gap-4 short:col-start-2 short:row-span-2 short:row-start-1 short:gap-2">
            <li>
              <Link href={ring} className={firstChoice}>
                <Choice strong icon={<TwoPhones />} title="Somebody near me" text={near} />
              </Link>
            </li>
            {practice && <li>{practice}</li>}
            <li>
              <ByButtonPhone teller={teller} child={child} helper={helper} />
            </li>
          </ul>

          <div className="flex flex-col items-start gap-1.5 short:col-start-1">
            <ButtonLink href={draw} look="light" data-next="" className="border-day/35! px-6 short:min-h-12">
              Draw the ending
            </ButtonLink>
            <p className="text-sm text-day/80">Alone? Draw what you think happened. It stays in this browser.</p>
          </div>
        </div>
        {help}
      </div>
    </>
  );
}

/** How a family calls a phone without internet. It only tells. Nothing here can be dialled, except our own helper where there is one. */
function ByButtonPhone({ teller, child, helper }: { teller: string; child?: string; helper?: ReactNode }) {
  const steps = [
    `A parent saves ${teller}'s number once.`,
    `${child ?? "Your child"} taps “Call ${teller}”, and the phone makes a normal call.`,
    `${teller} picks up as always. ${child ? "She" : teller} can also ring the family ${child ? "herself, whenever she likes" : "at any time"}.`,
  ];
  return (
    <details className={`group/phone ${quietCard}`}>
      <summary className={`${row} cursor-pointer list-none rounded-3xl [&::-webkit-details-marker]:hidden`}>
        <Choice icon={<ButtonPhone />} title={`${teller} has a button phone`} text="It works too, without an app or internet. See how." />
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0 transition-transform duration-150 ease-settle group-open/phone:rotate-180">
          <path d="m5 9 7 7 7-7" {...line} />
        </svg>
      </summary>
      <div className="px-4 pb-4 md:px-6 md:pb-6 short:px-3 short:pb-3">
        <ol className="flex flex-col gap-2.5 md:text-lg">
          {steps.map((text, i) => (
            <li key={text} className="flex gap-3">
              <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full border-2 border-current text-sm font-semibold">
                {i + 1}
              </span>
              <span className="min-w-0 leading-snug wrap-anywhere">{text}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-sm text-day/80">A normal call can cost money.{!helper && " This sample dials nobody."}</p>
        {helper}
      </div>
    </details>
  );
}
