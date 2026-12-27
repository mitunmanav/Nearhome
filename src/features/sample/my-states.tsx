import { ButtonLink } from "@/ui/button";

/** Shown on the visitor's own screens when this browser has no story yet. */
export function NoStory() {
  return (
    <div className="flex flex-1 flex-col items-start justify-center gap-5">
      <h1 className="text-[2rem] leading-tight md:text-4xl">There is no story of yours in this browser yet.</h1>
      <div className="flex flex-wrap items-center gap-3">
        <ButtonLink href="/demo/try">Tell a story</ButtonLink>
        <ButtonLink href="/demo/bedtime" look="plain">
          Hear the sample story
        </ButtonLink>
      </div>
    </div>
  );
}
