"use client";

import { useEffect, useRef, useState } from "react";

import type { ElderText } from "@/features/story/elder-text";
import { Problem } from "@/ui/layout";
import { TwoTaps } from "@/ui/two-taps";

import type { BookDrawing } from "./book-story";

type Props = {
  drawing: BookDrawing;
  alt: string;
  text: ElderText;
  freshUrl: () => Promise<string | null>;
  /** Only for a parent. Says if it worked. */
  remove?: () => Promise<boolean>;
};

/** One drawing. It loads when it comes near, holds its place until then, and opens larger on a tap. */
export function Picture({ drawing, alt, text, freshUrl, remove }: Props) {
  const { width, height, missing } = drawing;
  const [url, setUrl] = useState(drawing.url);
  const [state, setState] = useState<"fine" | "asking" | "lost">(url ? "fine" : "lost");
  const image = useRef<HTMLImageElement>(null);
  const large = useRef<HTMLDialogElement>(null);
  // One new address for each time it breaks. If that one doesn't work either, a tap asks again.
  const renewed = useRef(false);

  const renew = async () => {
    renewed.current = true;
    setState("asking");
    const next = await freshUrl().catch(() => null);
    if (next) setUrl(next);
    setState(next ? "fine" : "lost");
  };
  const broke = () => {
    if (renewed.current) setState("lost");
    else void renew();
  };

  // A picture can break before this page is awake. Then nobody was there to hear it.
  const brokeEarly = useRef(broke);
  useEffect(() => {
    if (image.current?.complete && !image.current.naturalWidth) brokeEarly.current();
  }, []);

  if (missing) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border-2 border-dashed border-line p-4 text-soft">
        <p>This drawing never arrived whole.</p>
        {remove && <Remove remove={remove} />}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        aria-label={state === "lost" ? undefined : alt}
        onClick={() => (state === "lost" ? void renew() : large.current?.showModal())}
        className="block w-full overflow-hidden rounded-2xl border-2 border-line bg-day transition-transform active:scale-[0.98]"
      >
        {url && state !== "lost" ? (
          // eslint-disable-next-line @next/next/no-img-element -- a private address that changes each time, already small
          <img ref={image} src={url} alt="" width={width} height={height} loading="lazy" decoding="async" onError={broke} onLoad={() => (renewed.current = false)} className="h-auto w-full" />
        ) : (
          <span className="grid place-items-center p-3 text-soft" style={{ aspectRatio: `${width} / ${height}` }}>
            {text.book.noPicture}
          </span>
        )}
      </button>

      <dialog
        ref={large}
        aria-label={alt}
        // A tap beside the picture closes it too.
        onClick={(event) => event.target === event.currentTarget && large.current?.close()}
        className="fixed inset-0 m-0 size-full max-h-none max-w-none bg-night p-4 text-day open:flex open:flex-col open:items-center open:justify-center open:gap-4"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- the same file as above */}
        {url && <img src={url} alt={alt} width={width} height={height} loading="lazy" className="min-h-0 w-auto max-w-full flex-initial rounded-2xl object-contain" />}
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => large.current?.close()} className="min-h-14 rounded-full border-2 border-day px-7 text-lg font-semibold">
            {text.book.close}
          </button>
          {remove && <Remove remove={remove} />}
        </div>
      </dialog>
    </>
  );
}

function Remove({ remove }: { remove: () => Promise<boolean> }) {
  const [state, setState] = useState<"still" | "busy" | "failed">("still");
  return (
    <>
      <TwoTaps
        label={state === "busy" ? "Removing" : "Remove"}
        sure="Tap again to remove for everyone"
        disabled={state === "busy"}
        onSure={async () => {
          setState("busy");
          setState((await remove().catch(() => false)) ? "busy" : "failed");
        }}
        className="min-h-14 bg-sheet"
      />
      {state === "failed" && (
        // White behind it, because the large view is dark.
        <div className="rounded-2xl bg-sheet">
          <Problem>That wasn&apos;t removed. Check the internet, then try again.</Problem>
        </div>
      )}
    </>
  );
}
