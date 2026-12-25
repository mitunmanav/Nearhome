import type { Metadata } from "next";

import { AloudSwitch } from "@/features/aloud/aloud-switch";
import { agreedFor } from "@/features/aloud/consent";
import { VoiceSwitch } from "@/features/ask/voice-switch";
import { CallsSwitch } from "@/features/call/calls-switch";
import { DeleteFamily, RenameFamily } from "@/features/family/family-name";
import { linkMessage } from "@/features/family/names";
import { PersonFormButton } from "@/features/family/person-form";
import { Phone } from "@/features/family/phone";
import { callName, requireRole } from "@/features/family/queries";
import { findLanguage } from "@/lib/languages";
import { serverClient } from "@/lib/supabase/server";
import type { Member } from "@/lib/supabase/types";
import { ButtonLink } from "@/ui/button";
import { WidePage } from "@/ui/wide-page";

export const metadata: Metadata = { title: "Family settings" };

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

/** People, their phones and what each may do. The family page keeps the stories. */
export default async function FamilySettings() {
  const { me, people, childName, several } = await requireRole("parent");
  const db = await serverClient();
  const [{ data: family }, { data: links }, drawings, voices] = await Promise.all([
    db.from("families").select("name, owner_id").eq("id", me.family_id).maybeSingle(),
    db.from("invites").select("member_id, expires_at").eq("family_id", me.family_id).is("opened_at", null).is("cancelled_at", null).gt("expires_at", new Date().toISOString()),
    agreedFor(db, me.family_id, "child_drawing"),
    agreedFor(db, me.family_id, "child_voice"),
  ]);
  const name = family?.name ?? `${childName}'s family`;
  const phone = (person: Member) => {
    const link = links?.find((one) => one.member_id === person.id);
    return (
      <Phone memberId={person.id} name={callName(person)} isIn={person.user_id !== null} waitsUntil={link ? day.format(new Date(link.expires_at)) : null} message={linkMessage(person, childName, several)} />
    );
  };
  const facts = (person: Member) => ({ id: person.id, name: person.display_name, calledAs: person.called_as ?? "", language: person.language });

  return (
    <WidePage home="/home" aside={<ButtonLink href="/home" look="quiet">Back to stories</ButtonLink>}>
      <h1 className="text-4xl wrap-anywhere">{name}</h1>
      <RenameFamily key={name} name={name} />

      <div className="mt-6 grid items-start gap-x-12 gap-y-10 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-8">
          {people.filter((p) => p.role === "child").map((child) => (
            <Person key={child.id} title={child.display_name} note="Hears only the stories you approve">
              {phone(child)}
              <PersonFormButton label="Change the name" role="child" person={facts(child)} />
              <AloudSwitch childId={child.id} childName={child.display_name} on={drawings.includes(child.id)} />
              <VoiceSwitch childId={child.id} childName={child.display_name} on={voices.includes(child.id)} />
            </Person>
          ))}
          <PersonFormButton label="Add another child" role="child" />
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          {people.filter((p) => p.role === "grandparent").map((elder) => (
            <Person key={elder.id} title={callName(elder)} note={`${elder.display_name}, tells stories in ${findLanguage(elder.language).english}`}>
              {phone(elder)}
              <PersonFormButton label="Change names or language" role="grandparent" person={facts(elder)} />
              <CallsSwitch elderId={elder.id} name={callName(elder)} childName={childName} off={elder.calls_off} />
            </Person>
          ))}
          <PersonFormButton label="Add another grandparent" role="grandparent" />
        </div>
      </div>

      <section className="mt-12 border-t-2 border-line pt-6">
        <h2 className="text-2xl">You</h2>
        <p className="mt-0.5 text-soft">{me.display_name}, parent</p>
        <PersonFormButton label="Change your name" role="parent" person={facts(me)} />
        {family?.owner_id === me.user_id && <DeleteFamily name={name} />}
      </section>
    </WidePage>
  );
}

function Person({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <section className="border-t-2 border-line pt-6">
      <h2 className="text-2xl wrap-anywhere">{title}</h2>
      <p className="mt-0.5 mb-3 text-soft wrap-anywhere">{note}.</p>
      <div className="flex flex-col items-start gap-1">{children}</div>
    </section>
  );
}
