import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AccountForm } from "@/features/family/account-form";
import { FamilyForm } from "@/features/family/family-form";
import { myFamily } from "@/features/family/queries";
import { supabaseIsSet } from "@/lib/env";
import { currentUser } from "@/lib/supabase/server";
import { Page, Problem } from "@/ui/layout";
import { SiteFooter } from "@/ui/site-footer";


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
      <Page place="hills">
        <FamilyForm />
        <SiteFooter />
      </Page>
    );
  }
  return (
    <Page place="roofs">
      <AccountForm startWith={have === "account" ? "sign-in" : "create"} />
      <SiteFooter />
    </Page>
  );
}
