import Link from "next/link";
import type { ReactNode } from "react";

import { Hoop } from "@/ui/art/hoop";
import { ButtonLink } from "@/ui/button";

/** The same look for the link to the real call and for the button of the practice, so that neither seems the right one. */
export const choiceLook =
  "flex h-full w-full flex-col items-center gap-2 rounded-3xl border-2 border-day/35 bg-day/8 px-3 py-4 text-center text-day no-underline transition-[transform,border-color] duration-150 ease-settle hover:border-lamp active:scale-[0.98] md:flex-row md:gap-5 md:p-6 md:text-left short:flex-row short:gap-3 short:p-3 short:text-left";

/** What stands on one of the two choices. */
export function Choice({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <>
      <span aria-hidden="true" className="grid size-13 shrink-0 place-items-center rounded-full bg-lamp text-[#300c43] md:size-16 short:size-11">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block font-heading text-lg leading-tight font-bold md:text-2xl short:text-base">{title}</span>
        <span className="mt-1 block text-sm leading-snug text-day/80 md:text-base short:text-sm">{text}</span>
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

type Props = {
  teller: string;
  face: ReactNode;
  /** The real call between two phones. */
  ring: string;
  /** The practice with Asha, or nothing where it isn't set up or doesn't speak the language. */
  practice: ReactNode;
  draw: string;
  /** Small, under the choices: what to ask. */
  help: ReactNode;
};

/** The call step of every story. It rings nobody by itself: two choices, then the way on. */
export function CallRoom({ teller, face, ring, practice, draw, help }: Props) {
  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-night" />
      <div data-night className="grid flex-1 content-center gap-x-14 gap-y-6 text-day lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:items-start short:gap-y-3">
        <div className="flex min-w-0 flex-col gap-5 md:gap-7 short:gap-3">
          {/* On a laptop the hoop, the heading and the questions beside them begin on one line. */}
          <div className="flex items-center gap-4 md:gap-7 lg:items-start short:items-center short:gap-3">
            <Hoop dark className="w-26 shrink-0 md:w-44 short:w-18">
              {face}
            </Hoop>
            <div className="min-w-0">
              <h1 className="text-[2.4rem] leading-[1.02] wrap-anywhere md:text-6xl short:text-3xl">Call {teller}</h1>
              <p className="mt-1.5 text-lg text-day/85 md:mt-3 md:text-xl short:mt-0 short:text-base">Only {teller} knows the ending.</p>
            </div>
          </div>

          <ul className={`grid gap-3 md:gap-4 ${practice ? "grid-cols-2" : ""}`}>
            <li>
              <Link href={ring} className={choiceLook}>
                <Choice icon={<TwoPhones />} title="With a second phone" text="A real call. Nothing is recorded." />
              </Link>
            </li>
            {practice && <li>{practice}</li>}
          </ul>

          <div className="flex flex-col items-start gap-2">
            <ButtonLink href={draw} look="light" data-next="" className="min-h-16 w-full px-8 text-xl sm:w-auto short:min-h-13">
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
