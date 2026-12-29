import type { ReactNode } from "react";

/**
 * A picture in an embroidery hoop. The rim is the unfinished line: it grows from 0 to 1 and never
 * closes by itself. Without a picture the cloth is empty, because nobody but the grandparent
 * knows what belongs there. It may hold their face, never a hint at the ending.
 *
 * `lamp` lights the gap. `rim` is the colour of the line that is drawn, `track` of the rest.
 */
type Props = { children?: ReactNode; done?: number; lamp?: boolean; closed?: boolean; dark?: boolean; className?: string };

const line = "M94.9 45.5 A45 45 0 1 1 77.9 14.6";
const gap = "M77.9 14.6 A45 45 0 0 1 94.9 45.5";

export function Hoop({ children, done = 1, lamp = true, closed = false, dark = false, className = "" }: Props) {
  return (
    <div className={`relative aspect-square shrink-0 ${className}`}>
      <div className={`absolute inset-[8.5%] overflow-hidden rounded-full *:absolute *:inset-0 *:size-full ${dark ? "bg-day/8" : "bg-sheet"}`}>{children}</div>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden="true">
        <path d={line} fill="none" className={dark ? "stroke-day/20" : "stroke-line"} strokeWidth="4.5" strokeLinecap="round" />
        <path
          d={line}
          pathLength="100"
          fill="none"
          className="stroke-current transition-[stroke-dashoffset] duration-500 ease-settle"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeDasharray="100 200"
          strokeDashoffset={100 - 100 * Math.min(1, Math.max(0.015, done))}
        />
        {closed && <path d={gap} fill="none" className="stroke-lamp" strokeWidth="4.5" strokeLinecap="round" />}
        {!closed && <circle cx="88.6" cy="28" r="4.4" className={`fill-lamp transition-opacity duration-500 ${lamp ? "opacity-100" : "opacity-0"}`} />}
      </svg>
    </div>
  );
}
