import type { ReactNode } from "react";

function Mark({ children, className = "size-6" }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const BookMark = ({ className }: { className?: string }) => (
  <Mark className={className}>
    <path d="M12 6.5C9.6 5 6.5 4.6 3.5 5v13c3-.4 6.1 0 8.5 1.5 2.4-1.5 5.5-1.9 8.5-1.5V5c-3-.4-6.1 0-8.5 1.5zm0 0v13" />
  </Mark>
);
export const GearMark = ({ className }: { className?: string }) => (
  <Mark className={className}>
    <path d="M4 7h9m5 0h2M4 17h2m5 0h9" />
    <circle cx="15.5" cy="7" r="2.5" />
    <circle cx="8.5" cy="17" r="2.5" />
  </Mark>
);
export const MicMark = ({ className }: { className?: string }) => (
  <Mark className={className}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
  </Mark>
);
