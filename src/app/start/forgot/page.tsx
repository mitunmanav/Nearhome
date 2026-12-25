import type { Metadata } from "next";

import { AskForLink } from "@/features/family/check-mail";
import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "Forgot password" };

export default function Forgot() {
  return (
    <Page place="roofs" aside={<ButtonLink href="/start?have=account" look="quiet">Sign in</ButtonLink>}>
      <AskForLink kind="recovery" title="Forgot your password?" text="We'll mail you a link to pick a new one. Your family and stories stay as they are." />
    </Page>
  );
}
