import type { Metadata } from "next";

import { AloudSwitch } from "@/features/aloud/aloud-switch";
import { agreedFor } from "@/features/aloud/consent";
import { VoiceSwitch } from "@/features/ask/voice-switch";
import { CallsSwitch } from "@/features/call/calls-switch";
import { ElderPhone } from "@/features/call/elder-phone";
import { DeleteFamily, RenameFamily } from "@/features/family/family-name";
import { linkMessage } from "@/features/family/names";
import { PersonFormButton } from "@/features/family/person-form";
import { Phone } from "@/features/family/phone";
import { callName, requireRole } from "@/features/family/queries";
import { ConnectCalls } from "@/features/phone/connect-calls";
import { connectState } from "@/features/phone/connect-state";
import { findLanguage } from "@/lib/languages";
import { currentUser, serverClient } from "@/lib/supabase/server";
import type { Member } from "@/lib/supabase/types";
import { clothLook, type Cloth } from "@/ui/art/cloth";
import { clothAt } from "@/ui/art/places";
import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";
import { SiteFooter } from "@/ui/site-footer";

export const metadata: Metadata = { title: "Family settings" };

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

/** People, their phones and what each may do. The family page keeps the stories. */
export default async function FamilySettings() {
  const { me, people, childName, several } = await requireRole("parent");
  const user = await currentUser();
  const guest = user?.isGuest === true;
  const db = await serverClient();
  const [{ data: family }, { data: links }, { data: phones }, drawings, voices, connect] = await Promise.all([
    db.from("families").select("name, owner_id").eq("id", me.family_id).maybeSingle(),
    db.from("invites").select("member_id, expires_at").eq("family_id", me.family_id).is("opened_at", null).is("cancelled_at", null).gt("expires_at", new Date().toISOString()),
    db.from("elder_phones").select("member_id, number").eq("family_id", me.family_id),
    agreedFor(db, me.family_id, "child_drawing"),
    agreedFor(db, me.family_id, "child_voice"),
    connectState(db, me.family_id),
  ]);
  const name = family?.name ?? `${childName}'s family`;
  const phone = (person: Member) => {
    const link = links?.find((one) => one.member_id === person.id);
    return (
      <Phone memberId={person.id} name={callName(person)} isIn={person.user_id !== null} waitsUntil={link ? day.format(new Date(link.expires_at)) : null} message={linkMessage(person, childName, several)} />
    );
  };
  const onDay = (at: string | null | undefined) => (at ? day.format(new Date(at)) : null);
  const facts = (person: Member) => ({ id: person.id, name: person.display_name, calledAs: person.called_as ?? "", language: person.language });

  return (
    <Page wide home="/home" aside={<ButtonLink href="/home" look="quiet">Back to stories</ButtonLink>}>
      <h1 className="text-[2.2rem] leading-[1.05] wrap-anywhere md:text-5xl xl:text-6xl">{name}</h1>
      <RenameFamily key={name} name={name} />

      <div className="mt-6 grid items-start gap-x-4 gap-y-8 md:grid-cols-2 lg:gap-x-6">
        <div className="flex min-w-0 flex-col items-start gap-4">
          {people.filter((p) => p.role === "child").map((child, i) => (
            <Person key={child.id} cloth={clothAt(i + 2)} title={child.display_name} note="Hears only the stories you approve">
              {phone(child)}
              <PersonFormButton label="Change the name" role="child" person={facts(child)} />
              <AloudSwitch childId={child.id} childName={child.display_name} on={drawings.includes(child.id)} />
              <VoiceSwitch childId={child.id} childName={child.display_name} on={voices.includes(child.id)} />
            </Person>
          ))}
          <PersonFormButton label="Add another child" role="child" />
        </div>
        <div className="flex min-w-0 flex-col items-start gap-4">
          {people.filter((p) => p.role === "grandparent").map((elder, i) => (
            <Person key={elder.id} cloth={clothAt(i)} title={callName(elder)} note={`${elder.display_name}, tells stories in ${findLanguage(elder.language).english}`}>
              {phone(elder)}
              <PersonFormButton label="Change names or language" role="grandparent" person={facts(elder)} />
              <ElderPhone elderId={elder.id} name={callName(elder)} number={phones?.find((one) => one.member_id === elder.id)?.number ?? null} />
              <CallsSwitch elderId={elder.id} name={callName(elder)} childName={childName} off={elder.calls_off} />
            </Person>
          ))}
          <PersonFormButton label="Add another grandparent" role="grandparent" />
        </div>
      </div>

      {connect && (
        <ConnectCalls
          since={onDay(connect.since)}
          helper={connect.helper}
          familyPhone={connect.familyPhone && { number: connect.familyPhone.number, agreed: onDay(connect.familyPhone.agreed_at) }}
          elders={people
            .filter((p) => p.role === "grandparent" && !p.calls_off)
            .map((elder) => {
              const yes = connect.elders.find((one) => one.member_id === elder.id);
              return { name: callName(elder), number: phones?.find((one) => one.member_id === elder.id)?.number ?? null, agreed: onDay(yes?.agreed_at), recorded: onDay(yes?.recorded_at) };
            })}
        />
      )}

      <section className="mt-8 rounded-3xl bg-sheet p-5 md:p-7">
        <h2 className="text-2xl">You</h2>
        <p className="mt-0.5 text-soft">{me.display_name}, parent</p>
        {guest && (
          <p className="mt-2 max-w-[66ch] text-soft">
            This family belongs to this browser. If its data is cleared, or you open Nearhome in another browser, you can&apos;t come back to it. The phones that came in with a link keep working.
          </p>
        )}
        <PersonFormButton label="Change your name" role="parent" person={facts(me)} />
        {family?.owner_id === me.user_id && <DeleteFamily name={name} guest={guest} />}
      </section>
      <SiteFooter />
    </Page>
  );
}

function Person({ title, cloth, note, children }: { title: string; cloth: Cloth; note: string; children: React.ReactNode }) {
  return (
    <section className="w-full rounded-3xl bg-sheet p-5 md:p-7">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className={`grid size-12 shrink-0 place-items-center rounded-full font-heading text-2xl font-bold text-day ${clothLook[cloth]}`}>
          {[...title][0]}
        </span>
        <h2 className="min-w-0 self-center text-2xl wrap-anywhere">{title}</h2>
      </div>
      <p className="mt-2 mb-3 text-soft wrap-anywhere">{note}.</p>
      <div className="flex flex-col items-start gap-1">{children}</div>
    </section>
  );
}
