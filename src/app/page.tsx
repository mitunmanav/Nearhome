import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";
import { StoryLoop } from "@/ui/story-loop";

export default function Welcome() {
  return (
    <Page aside={<ButtonLink href="/start?have=account" look="quiet">Sign in</ButtonLink>}>
      <h1 className="text-[2.6rem] sm:text-6xl">Stories that stop before the ending</h1>
      <p className="mt-3 max-w-[34ch] text-lg text-soft">
        Grandparents tell a story in their own language. Kids hear it at bedtime, then call to learn how it ends.
      </p>
      <div className="my-4">
        <StoryLoop />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <ButtonLink href="/start">Start your family</ButtonLink>
        <ButtonLink href="/demo" look="plain">See a sample story</ButtonLink>
      </div>
      <p className="mt-8 border-t-2 border-line pt-5 text-soft">
        Only your family can open your family&apos;s stories. A parent hears each one first.
      </p>
    </Page>
  );
}
