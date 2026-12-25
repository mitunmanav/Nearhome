import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";

import { CallPage } from "@/features/call/call-page";
import { callAddress, callProps } from "@/features/call/call-props";
import { CallWatch } from "@/features/call/incoming";
import { requireRole } from "@/features/family/queries";
import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Call" };
export const viewport: Viewport = { themeColor: "#17143a" };

/** Both sides open the same plain address. Who is signed in decides what it shows. */
export default async function Call({ searchParams }: PageProps<"/call">) {
  const { me, people } = await requireRole("child", "parent", "grandparent");
  const { with: wanted } = await searchParams;

  const lines = people.flatMap((person) => callProps(me, people, person) ?? []);
  const line = lines.length === 1 ? lines[0] : lines.find((one) => one.elderId === wanted);
  if (line) return <CallPage key={line.elderId} call={line} />;
  // Calls are off, or there is nobody to call.
  if (!lines.length) redirect("/open");

  return (
    <Page home="/open">
      <h1 className="mb-6 text-4xl">Who do you want to call?</h1>
      {lines.map((one) => (
        <CallWatch key={one.elderId} call={one} />
      ))}
      <div className="flex flex-col gap-4">
        {lines.map((one) => (
          <ButtonLink key={one.elderId} href={callAddress(one.elderId)} look="plain" className="min-h-16 text-xl">
            Call {one.name}
          </ButtonLink>
        ))}
      </div>
    </Page>
  );
}
