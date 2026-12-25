"use client";

import { Button } from "@/ui/button";
import { Page } from "@/ui/layout";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <Page place="pond">
      <h1 className="text-4xl md:text-5xl">This page didn&apos;t load</h1>
      <p className="mt-2 mb-6 text-soft">Your stories are safe. Check your internet, then try again.</p>
      <Button onClick={reset}>Try again</Button>
    </Page>
  );
}
