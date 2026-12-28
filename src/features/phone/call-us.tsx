import { showPhone } from "@/features/call/phone-number";

/** For any phone at all: ring Asha and play the grandmother. Only the crow's story, because that is the one she asks about. */
export function CallUs({ number }: { number: string }) {
  return (
    <section aria-labelledby="ring-asha" className="mt-4 border-t-2 border-day/20 pt-4">
      <h2 id="ring-asha" className="text-xl">
        No smartphone? Any phone works.
      </h2>
      <p className="mt-1.5 leading-snug md:text-lg">Ring this number and play Nani. Asha, a computer helper, asks how the crow&apos;s story ends.</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
        <a href={`tel:${number}`} className="inline-flex min-h-12 items-center font-heading text-[1.7rem] leading-tight font-bold whitespace-nowrap text-day tabular-nums underline underline-offset-4 md:text-4xl">
          {showPhone(number)}
        </a>
        {/* On a computer the number is there to be read. On a phone one tap rings. */}
        <a href={`tel:${number}`} aria-label="Call Asha" className="hidden min-h-13 items-center rounded-full bg-lamp px-8 text-lg font-semibold text-[#300c43] no-underline transition-transform active:scale-[0.97] pointer-coarse:inline-flex">
          Call
        </a>
      </div>
      <p className="mt-3 text-sm text-day/80">
        Your phone company&apos;s normal price applies. Asha is Sarvam&apos;s voice helper, and Sarvam may keep a recording. For grown-ups, or a child with a grown-up.
      </p>
    </section>
  );
}
