import { UnfinishedLine } from "@/features/kid/unfinished-line";
import { ButtonLink } from "@/ui/button";

/** The one big moment: the line that was open since the first evening closes, once and calmly. */
export function Closing({ rests, book = "/book" }: { rests: boolean; book?: string }) {
  return (
    <div data-night className="animate-arrive fixed inset-0 flex flex-col items-center justify-center-safe gap-8 overflow-y-auto bg-night px-6 py-8 text-center short:gap-3 short:py-3 text-day">
      <UnfinishedLine night width={4} done={1} open closed="now" className="size-[min(15rem,40dvh)] md:size-[min(26rem,46dvh)] short:size-[min(10rem,40dvh)] shrink-0" />
      <div role="status">
        <h1 className="text-[2.6rem] md:text-7xl short:text-3xl">{rests ? "What a good idea" : "Now the story is whole"}</h1>
        <p className="mt-3 text-xl text-day/85">Your drawing is in the family book.</p>
      </div>
      <ButtonLink href={book} className="min-h-16 px-8 text-xl">
        Open the family book
      </ButtonLink>
    </div>
  );
}
