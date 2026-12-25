import type { ReactNode } from "react";

import { Wordmark } from "./layout";

/** Like `Page`, for a screen that shows two things side by side when there is room. */
export function WidePage({ children, aside, home }: { children: ReactNode; aside?: ReactNode; home?: string }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] md:px-10">
      <header className="mb-6 flex items-center justify-between gap-4">
        <Wordmark href={home} />
        {aside}
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
