import type { Metadata } from "next";

import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";

export const metadata: Metadata = { title: "This page isn't here" };

export default function NotFound() {
  return (
    <Page place="pond">
      <h1 className="text-4xl md:text-5xl">This page isn&apos;t here</h1>
      <p className="mt-2 mb-6 text-soft">The link may be old, or the story was removed.</p>
      <ButtonLink href="/open">Go to Nearhome</ButtonLink>
    </Page>
  );
}
