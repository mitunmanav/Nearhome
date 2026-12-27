import { ButtonLink } from "@/ui/button";

/** After the practice the real call comes first, because that is what was practised. */
export function AfterPractice({ ring, draw }: { ring: string; draw: string }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <ButtonLink href={ring} className="min-h-16 px-8 text-xl short:min-h-13">
        Call on a second phone
      </ButtonLink>
      <ButtonLink href={draw} look="plain" className="min-h-13 px-7 text-lg short:min-h-12 short:text-base">
        Draw the ending
      </ButtonLink>
    </div>
  );
}
