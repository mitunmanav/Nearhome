"use client";

import { useState, useTransition } from "react";

import { NumberForm } from "@/features/call/number-form";
import { showPhone } from "@/features/call/phone-number";
import { Button } from "@/ui/button";
import { Problem } from "@/ui/layout";

import { saveFamilyPhone, setConnectConsent } from "./actions";

/** Days are words already, such as "28 December". Nothing means that this yes is missing. */
export type ElderYes = { name: string; number: string | null; agreed: string | null; recorded: string | null };
type Props = {
  /** The day of the parent's yes, or nothing while it is off. */
  since: string | null;
  helper: string;
  familyPhone: { number: string; agreed: string | null } | null;
  elders: ElderYes[];
  save?: typeof setConnectConsent;
  savePhone?: typeof saveFamilyPhone;
};

/**
 * Off at the start. Two people who get connected never hear Asha's notice together, and one of them may be a
 * child. So it says that these calls are recorded before a parent can say yes, and as long as the yes stands.
 */
export function ConnectCalls({ since, helper, familyPhone, elders, save = setConnectConsent, savePhone = saveFamilyPhone }: Props) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [busy, start] = useTransition();
  const who = elders.length === 1 ? elders[0].name : "a grandparent";
  const recorded = `Sarvam records these calls, also what ${who} and your child say to each other. Calls inside Nearhome are not recorded.`;

  const change = (to: boolean) =>
    start(async () => {
      const saved = await save(to).catch(() => false);
      setFailed(!saved);
      if (saved) setOpen(false);
    });

  return (
    <section aria-labelledby="connect-calls" className="mt-8 rounded-3xl bg-sheet p-5 md:p-7">
      <h2 id="connect-calls" className="text-2xl">
        Asha may connect calls
      </h2>
      <p className="mt-1 max-w-[66ch] text-soft">
        For a grandparent with a button phone. {elders.length === 1 ? who : "They"} can ring Asha, our computer helper, and she connects the call with your family&apos;s phone. Then only the two of you talk.
      </p>
      {since ? (
        <>
          <p className="mt-3 max-w-[66ch] font-semibold">On since {since}. {recorded}</p>
          <h3 className="mt-5 text-xl">Who else has to say yes</h3>
          <ul className="mt-2 flex max-w-[66ch] flex-col gap-3">
            <li>
              <p className="font-semibold">Your family&apos;s phone</p>
              <p className="text-soft">
                {!familyPhone
                  ? "Save its number first."
                  : familyPhone.agreed
                    ? `Said yes on ${familyPhone.agreed}.`
                    : `One step is left. From this phone, ring ${showPhone(helper)} once and say yes to Asha.`}
              </p>
              <NumberForm
                number={familyPhone?.number ?? null}
                add="Add your family's phone number"
                change="Change your family's phone number"
                hint="Only numbers in India for now."
                save={savePhone}
              >
                The phone that rings when Asha connects a call. It must be a phone of your own. A new number has to say yes again. Only parents in this family see it here, and Sarvam gets it to connect a call.
              </NumberForm>
            </li>
            {elders.map((elder) => (
              <li key={elder.name}>
                <p className="font-semibold wrap-anywhere">{elder.name}</p>
                <p className="text-soft">{elderLine(elder, helper)}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 max-w-[66ch] text-soft">Between 9 AM and 8 PM in India, at most 2 calls a day. Before each call Asha says that it is recorded and asks again. “Stop” to Asha from either phone ends it all.</p>
          <Button look="quiet" className="mt-2 -ml-3" onClick={() => change(false)} disabled={busy}>
            Stop connecting calls
          </Button>
        </>
      ) : open ? (
        <div className="animate-arrive mt-3 max-w-[60ch] rounded-3xl bg-sky p-5">
          <p className="font-semibold">{recorded}</p>
          <p className="mt-2">
            Nobody is connected until your family&apos;s phone and {who} have said yes to Asha too. How long Sarvam keeps a recording is a setting at Sarvam. You can stop at any time. Then no more calls are connected, but recordings that Sarvam already has can&apos;t be called back by us.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button look="plain" onClick={() => change(true)} disabled={busy}>
              Yes, I agree
            </Button>
            <Button look="quiet" onClick={() => setOpen(false)} disabled={busy}>
              Not now
            </Button>
          </div>
        </div>
      ) : (
        <Button look="quiet" className="mt-2 -ml-3" onClick={() => setOpen(true)}>
          Let Asha connect calls
        </Button>
      )}
      {failed && <Problem>That wasn&apos;t saved. Check the internet, then try again.</Problem>}
    </section>
  );
}

function elderLine({ name, number, agreed, recorded }: ElderYes, helper: string) {
  if (!number) return `Save ${name}'s phone number above first.`;
  if (!number.startsWith("+91")) return "Asha can only connect Indian phone numbers.";
  if (!agreed) return `One step is left. From ${name}'s phone, ring ${showPhone(helper)} once and say yes to Asha.`;
  if (!recorded) return `Said yes to Asha on ${agreed}, but not yet to recorded calls. Asha asks when ${name} rings her next time.`;
  return `Said yes on ${agreed}, and to recorded calls on ${recorded}.`;
}
