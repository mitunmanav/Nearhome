import type { ComponentProps } from "react";

const box = "min-h-13 w-full rounded-2xl border-2 border-line bg-sheet px-4 text-ink placeholder:text-soft/60 focus:border-leaf focus:outline-none";

export function Field({ label, hint, ...rest }: ComponentProps<"input"> & { label: string; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-semibold">{label}</span>
      <input className={box} {...rest} />
      {hint && <span className="mt-1 block text-sm text-soft">{hint}</span>}
    </label>
  );
}

export function Select({ label, children, ...rest }: ComponentProps<"select"> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-semibold">{label}</span>
      <select className={box} {...rest}>
        {children}
      </select>
    </label>
  );
}

/** For more than one line. It grows with its text where the browser can. */
export function TextArea({ label, ...rest }: ComponentProps<"textarea"> & { label: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-semibold">{label}</span>
      <textarea rows={3} className={`${box} field-sizing-content py-3`} {...rest} />
    </label>
  );
}
