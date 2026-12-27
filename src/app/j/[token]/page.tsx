import type { Metadata } from "next";
import { z } from "zod";

import { Join } from "@/features/family/join";
import { joinNames } from "@/features/family/names";
import { elderText } from "@/features/story/elder-text";
import { supabaseIsSet } from "@/lib/env";
import { serverClient } from "@/lib/supabase/server";
import { Page } from "@/ui/layout";

// The address is a private key, so it must not reach search engines or other sites.
export const metadata: Metadata = { title: "Your family link", robots: { index: false }, referrer: "no-referrer" };

const invite = z.object({
  name: z.string(),
  called_as: z.string().nullable(),
  role: z.enum(["child", "grandparent"]),
  language: z.string(),
  child_names: z.array(z.string()).nullable(),
});

async function readInvite(token: string) {
  if (!supabaseIsSet || !/^[0-9a-f]{32}$/.test(token)) return null;
  const db = await serverClient();
  const { data } = await db.rpc("peek_invite", { token });
  return invite.safeParse(data).data ?? null;
}

export default async function OpenLink({ params }: PageProps<"/j/[token]">) {
  const { token } = await params;
  const person = await readInvite(token);

  if (!person) {
    return (
      <Page place="pond">
        <h1 className="text-4xl md:text-5xl">This link has stopped working</h1>
        <p className="mt-3 text-lg text-soft">It may be older than 7 days, replaced by a newer one, switched off, or already open on another phone. Ask your family to send a new link.</p>
      </Page>
    );
  }

  if (person.role === "child") {
    return (
      <Page place="yard">
        <h1 className="text-5xl wrap-anywhere md:text-6xl">Hi {person.name}!</h1>
        <p className="mt-3 mb-8 text-lg text-soft">This is your story room. Your family&apos;s stories wait for you here.</p>
        <Join token={token} label="Open my room" busyLabel="Opening" />
      </Page>
    );
  }

  const { text, lang } = elderText(person.language);
  const children = person.child_names ?? [];
  return (
    <Page place="tree">
      <div lang={lang}>
        <p className="font-heading text-2xl font-bold text-leaf">{person.called_as ?? person.name},</p>
        <h1 className="mt-1 text-[2.2rem] wrap-anywhere md:text-5xl">{text.asks(joinNames(children, lang), children.length > 1)}</h1>
        <p className="mt-4 mb-8 text-xl">{text.how}</p>
        <Join token={token} label={text.agree} busyLabel={text.opening} />
        <p className="mt-6 text-soft">{text.voiceNote}</p>
      </div>
    </Page>
  );
}
