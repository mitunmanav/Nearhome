import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AccountForm } from "@/features/family/account-form";
import { FamilyForm } from "@/features/family/family-form";
import { myFamily } from "@/features/family/queries";
import { supabaseIsSet } from "@/lib/env";
import { currentUser } from "@/lib/supabase/server";
import { Page, Problem } from "@/ui/layout";
import { StoryLoop } from "@/ui/story-loop";

export const metadata: Metadata = { title: "Start" };

export default async function Start({ searchParams }: PageProps<"/start">) {
  if (!supabaseIsSet) {
    return (
      <Page>
        <Problem>The database isn&apos;t connected yet. Open /setup-check to see what is missing.</Problem>
      </Page>
    );
  }

  const user = await currentUser();
  if (user && (await myFamily())) redirect("/open");
  const { have } = await searchParams;
  if (user && !user.isGuest) {
    return (
      <Page>
        <FamilyForm />
      </Page>
    );
  }
  return (
    <Page wide>
      <div className="mx-auto grid w-full max-w-xl flex-1 gap-x-20 lg:max-w-none lg:grid-cols-2 lg:content-center lg:pb-16">
        <AccountForm startWith={have === "account" ? "sign-in" : "create"} />
        <div className="hidden self-center lg:block">
          <StoryLoop />
        </div>
      </div>
    </Page>
  );
}
