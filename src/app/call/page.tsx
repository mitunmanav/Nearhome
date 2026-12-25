import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";

import { CallPage } from "@/features/call/call-page";
import { callAddress, callProps } from "@/features/call/call-props";
import { PhoneMark } from "@/features/call/call-screen";
import { CallWatch } from "@/features/call/incoming";
import { endingsOf } from "@/features/draw/endings";
import { requireRole } from "@/features/family/queries";
import { serverClient } from "@/lib/supabase/server";
import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Call" };
export const viewport: Viewport = { themeColor: "#17143a" };

async function approvedStories(familyId: string) {
  const db = await serverClient();
  const { data } = await db
    .from("stories")
    .select("id, title, teller_id, kind")
    .eq("family_id", familyId)
    .eq("kind", "story")
    .not("approved_at", "is", null)
    .order("approved_at", { ascending: false })
    .limit(50);
  return data ?? [];
}

async function phoneNumbers(familyId: string) {
  const db = await serverClient();
  const { data } = await db.from("elder_phones").select("member_id, number").eq("family_id", familyId);
  return new Map(data?.map((row) => [row.member_id, row.number]));
}

/** Both sides open the same plain address. Who is signed in decides what it shows. */
export default async function Call({ searchParams }: PageProps<"/call">) {
  const { me, people } = await requireRole("child", "parent", "grandparent");
  const { with: wanted, story } = await searchParams;

  const [stories, phones] = me.role === "grandparent" ? [[], new Map<string, string>()] : await Promise.all([approvedStories(me.family_id), phoneNumbers(me.family_id)]);
  const lines = people.flatMap((person) => {
    const line = callProps(me, people, person);
    return line ? { ...line, phone: phones.get(person.id), noApp: person.user_id === null, endings: endingsOf(stories, person.id, story) } : [];
  });
  const line = lines.length === 1 ? lines[0] : lines.find((one) => one.elderId === wanted);
  if (line) return <CallPage key={line.elderId} call={line} />;
  // Calls are off, or there is nobody to call.
  if (!lines.length) redirect("/open");

  return (
    <Page home="/open" place="roofs">
      <h1 className="mb-6 text-4xl md:text-5xl">Who do you want to call?</h1>
      {lines.map((one) => (
        <CallWatch key={one.elderId} call={one} />
      ))}
      <div className="flex flex-col gap-4">
        {lines.map((one) => (
          <ButtonLink key={one.elderId} href={callAddress(one.elderId)} look="plain" className="min-h-16 py-2 text-xl wrap-anywhere">
            <PhoneMark size="size-7" />
            Call {one.name}
          </ButtonLink>
        ))}
      </div>
    </Page>
  );
}
