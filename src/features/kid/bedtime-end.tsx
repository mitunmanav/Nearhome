/** What the child sees when the voice stops. The question stays open: only the grandparent has the answer. */
export function BedtimeEnd({ teller }: { teller: string }) {
  return (
    <div className="transition-opacity delay-700 duration-1000 starting:opacity-0">
      <h1 className="text-[3.4rem]">And then?</h1>
      <p className="mt-3 text-xl">Only {teller} knows the ending.</p>
    </div>
  );
}
