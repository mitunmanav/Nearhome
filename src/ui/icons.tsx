import type { ComponentProps } from "react";

type IconProps = ComponentProps<"svg">;

/** The Nearhome mark: a house with a heart inside. */
export function LogoMark({ className = "", ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 68 56" className={className} aria-hidden="true" {...rest}>
      <path fill="currentColor" d="M6 25Q6 20 12 16L26 5Q34 -1 42 5L56 16Q62 20 62 26V43Q62 54 51 54H17Q6 54 6 43Z" />
      <path d="M34 45C11 32 23 16 34 26C45 16 57 32 34 45" fill="#ffda73" />
    </svg>
  );
}

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function ArrowIcon({ className = "", ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...rest}>
      <path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CrossIcon({ className = "", ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...rest}>
      <path d="m5 5 14 14M19 5 5 19" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function BookIcon({ className = "", ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...rest}>
      <path d="M12 6C9 4 6 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2v15" {...stroke} />
    </svg>
  );
}

export function MoonIcon({ className = "", ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...rest}>
      <path d="M20.5 15A9 9 0 0 1 9 3.5 9 9 0 1 0 20.5 15Z" fill="currentColor" />
    </svg>
  );
}

export function PhoneIcon({ className = "", ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...rest}>
      <rect x="5" y="2" width="14" height="20" rx="3" {...stroke} />
      <path d="M11 18h2" {...stroke} />
    </svg>
  );
}

export function HomeIcon({ className = "", ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...rest}>
      <path d="M3 10Q3 9 4 8l6-5q2-1.6 4 0l6 5q1 1 1 2v9q0 2-2 2h-4q-1 0-1-1v-4h-4v4q0 1-1 1H5q-2 0-2-2z" fill="currentColor" />
    </svg>
  );
}

export function RaysIcon({ className = "", ...rest }: IconProps) {
  return (
    <svg viewBox="0 0 54 64" className={className} aria-hidden="true" {...rest}>
      <path d="m46 23-20-18M4 30l27 10M14 59l18-4" fill="none" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
    </svg>
  );
}

/** The theme switch: a moon in light, a sun in dark. Which one shows is set in globals.css. */
export function ThemeIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <g className="theme-sun">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
      </g>
      <path className="theme-moon" d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z" />
    </svg>
  );
}
