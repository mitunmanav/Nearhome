import { ButtonLink } from "@/ui/button";

/** Under every try that can't go on: limits, a slow answer, no microphone. The sample story needs none of these. */
export function SampleWayOn({ look = "plain", className = "" }: { look?: "plain" | "light"; className?: string }) {
  return (
    <ButtonLink href="/demo/bedtime" look={look} className={className}>
      Hear the sample story
    </ButtonLink>
  );
}
