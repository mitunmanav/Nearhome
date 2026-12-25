/**
 * The line that never closes. It grows from 0 to 1, and still leaves a gap: the
 * missing piece is the ending, and only a call has it. `open` lights the lamp in the gap.
 */
export function UnfinishedLine({ done, open, night = open, width = 5, className = "mx-auto size-24" }: { done: number; open: boolean; night?: boolean; width?: number; className?: string }) {
  const whole = 88;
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
        strokeDashoffset={100 - whole * Math.max(done, 0.02) - (open ? 12 : 0)}
      />
      <circle cx="53" cy="20.6" r="5" className={`fill-lamp transition-opacity duration-500 ${open ? "opacity-100" : "opacity-0"}`} />
    </svg>
  );
}
