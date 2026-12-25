/**
 * For a grandparent who can't be called any more, whatever the reason. It asks nobody to call,
 * and doesn't say why.
 */
export const restingEnd = { title: "The story rests here", more: "What do you think happened next?" };

/** What the child sees when the voice stops. The question stays open: only the grandparent has the answer. */
export function BedtimeEnd({ teller, rests }: { teller: string; rests: boolean }) {
  return (
    <div className="transition-opacity delay-700 duration-1000 starting:opacity-0">
      <h1 className={rests ? "text-[2.2rem]" : "text-[3.4rem]"}>{rests ? restingEnd.title : "And then?"}</h1>
      <p className="mt-3 text-xl">{rests ? restingEnd.more : `Only ${teller} knows the ending.`}</p>
    </div>
  );
}
