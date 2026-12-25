import Link from "next/link";
import type { ComponentProps } from "react";

type Look = "main" | "plain" | "light" | "quiet" | "alarm";

const base =
  "inline-flex min-h-13 items-center justify-center gap-2 rounded-full text-center font-semibold no-underline transition-[transform,background-color,opacity] duration-150 ease-settle active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const looks: Record<Look, string> = {
  main: "px-6 bg-lamp text-ink shadow-[inset_0_-3px_0_var(--color-lamp-deep)] hover:bg-lamp-deep",
  plain: "px-6 border-2 border-ink text-ink hover:bg-ink/5",
  /** The same as plain, on cloth and in the dark. */
  light: "px-6 border-2 border-day/70 text-day hover:bg-day/10",
  quiet: "px-3 text-left text-leaf underline underline-offset-4 hover:text-ink",
  alarm: "px-3 text-left text-alarm underline underline-offset-4 hover:text-ink",
};

export function Button({ look = "main", className = "", type = "button", ...rest }: ComponentProps<"button"> & { look?: Look }) {
  return <button type={type} className={`${base} ${looks[look]} ${className}`} {...rest} />;
}

export function ButtonLink({ look = "main", className = "", ...rest }: ComponentProps<typeof Link> & { look?: Look }) {
  return <Link className={`${base} ${looks[look]} ${className}`} {...rest} />;
}
