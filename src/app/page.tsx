import { ButtonLink } from "@/ui/button";
import { Page } from "@/ui/layout";
import { StoryLoop } from "@/ui/story-loop";

/** On a phone the picture stands between the words and the buttons. Where there is room, it stands beside them. */
export default function Welcome() {
  return (
    <Page wide aside={<ButtonLink href="/start?have=account" look="quiet">Sign in</ButtonLink>}>
      <div className="grid flex-1 content-start gap-x-16 md:grid-cols-2 md:content-center md:pb-16 short:pb-0">
        <div className="md:self-end">
          <h1 className="text-[2.6rem] md:text-5xl lg:text-7xl short:text-4xl">Stories that stop before the ending</h1>
          <p className="mt-3 max-w-[34ch] text-lg text-soft lg:mt-5 lg:text-xl">
            Grandparents tell a story in their own language. Kids hear it at bedtime, then call to learn how it ends.
          </p>
        </div>
        <div className="mx-auto my-4 w-full max-w-lg md:row-span-2 md:my-0 md:self-center short:max-w-xs">
          <StoryLoop />
        </div>
        <div className="md:mt-8 md:self-start short:mt-4">
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:flex">
            <ButtonLink href="/start">Start your family</ButtonLink>
            <ButtonLink href="/demo" look="plain">See a sample story</ButtonLink>
          </div>
          <p className="mt-8 border-t-2 border-line pt-5 text-soft md:max-w-[46ch] short:mt-4 short:pt-3">
            Only your family can open your family&apos;s stories. A parent hears each one first.
          </p>
        </div>
      </div>
    </Page>
  );
}
