import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PasswordForm } from "@/features/family/password-form";
import { supabaseIsSet } from "@/lib/env";
import { currentUser } from "@/lib/supabase/server";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "New password" };

export default async function PasswordPage() {
  const user = supabaseIsSet ? await currentUser() : null;
  if (!user || user.isGuest) redirect("/start/forgot");
  return (
    <Page place="roofs">
      <PasswordForm />
    </Page>
  );
}
