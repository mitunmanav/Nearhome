"use client";

import { saveElderPhone } from "./actions";
import { NumberForm } from "./number-form";

type Props = { elderId: string; name: string; number: string | null; save?: typeof saveElderPhone };

/** A grandparent's phone number, for a normal call. It works for a button phone too. */
export function ElderPhone({ elderId, name, number, save = saveElderPhone }: Props) {
  return (
    <NumberForm
      number={number}
      add="Add a phone number"
      change="Change the phone number"
      hint="Outside India, start with + and the country, such as +1."
      save={(typed) => save(elderId, typed)}
    >
      For a normal phone call to {name}, also on a button phone. Ask {name} first. Parents and children in this family can see the number and call it.
    </NumberForm>
  );
}
