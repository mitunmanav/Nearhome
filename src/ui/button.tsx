import Link from "next/link";
import type { ComponentProps } from "react";

type Look = "main" | "plain" | "quiet" | "alarm";

const base =
  "inline-flex min-h-13 items-center justify-center gap-2 rounded-full px-6 text-center font-semibold no-underline transition-[transform,background-color,opacity] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const looks: Record<Look, string> = {
  main: "bg-lamp text-ink hover:bg-lamp-deep",
  plain: "border-2 border-ink text-ink hover:bg-ink/5",
  quiet: "px-3 text-leaf underline underline-offset-4 hover:text-ink",
  alarm: "px-3 text-alarm underline underline-offset-4 hover:text-ink",
};

export function Button({ look = "main", className = "", type = "button", ...rest }: ComponentProps<"button"> & { look?: Look }) {
  return <button type={type} className={`${base} ${looks[look]} ${className}`} {...rest} />;
}

export function ButtonLink({ look = "main", className = "", ...rest }: ComponentProps<typeof Link> & { look?: Look }) {
  return <Link className={`${base} ${looks[look]} ${className}`} {...rest} />;
}
