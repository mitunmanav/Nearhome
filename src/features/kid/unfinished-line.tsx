type Props = { done: number; open: boolean; closed?: "now" | "before"; night?: boolean; width?: number; className?: string };

/**
 * The line that never closes by itself. It grows from 0 to 1, and still leaves a gap: the
 * missing piece is the ending, and only a call has it. `open` lights the lamp in the gap.
 *
 * Only a drawing of the ending closes it. "now" lets the missing piece draw itself, once.
 * "before" is for a story that was closed earlier. With reduced motion both look the same.
 */
export function UnfinishedLine({ done, open, closed, night = open, width = 5, className = "mx-auto size-24" }: Props) {
  const whole = 88;
  const closing = closed === "now";
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path d="M55.9 30.3 A24 24 0 1 1 46.8 12.9" pathLength="100" fill="none" className={night ? "stroke-day/15" : "stroke-line"} strokeWidth={width} strokeLinecap="round" />
      <path
        d="M55.9 30.3 A24 24 0 1 1 46.8 12.9"
        pathLength="100"
        fill="none"
        className="stroke-current transition-[stroke-dashoffset] duration-500 ease-settle"
        strokeWidth={width}
        strokeLinecap="round"
        strokeDasharray="100"
        strokeDashoffset={100 - whole * Math.max(done, 0.02) - (open || closed ? 12 : 0)}
      />
      {closed && (
        <path
          d="M46.8 12.9 A24 24 0 0 1 55.9 30.3"
          pathLength="100"
          fill="none"
          className={`stroke-lamp ${closing ? "animate-close" : ""}`}
          strokeWidth={width}
          strokeLinecap="round"
          // The long pause keeps a second dot away from the far end.
          strokeDasharray="100 200"
        />
      )}
      {(!closed || closing) && (
        <circle cx="53" cy="20.6" r="5" className={`fill-lamp transition-opacity duration-500 ${open ? "opacity-100" : "opacity-0"} ${closing ? "animate-melt" : ""}`} />
      )}
    </svg>
  );
}
