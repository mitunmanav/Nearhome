import type { ReactNode } from "react";

/**
 * The story cards with one quiet line under them. The cards are as tall as the screen leaves room
 * for, so `--above` here counts the frame, the line and the edge below it, and nothing has to be
 * scrolled. A phone on its side is too low for that: there the line waits below the cards.
 */
export function CardsPage({ children, note, longNote = false }: { children: ReactNode; note?: string; longNote?: boolean }) {
  // One more line of small text on a phone.
  const room = longNote ? "[--above:13.25rem]" : "[--above:12rem]";
  return (
    <div className={`flex flex-1 flex-col ${room} md:[--above:13.25rem] lg:[--above:10rem] short:[--above:4.75rem]`}>
      {children}
      {note && <p className="mt-3 text-sm text-soft transition-colors duration-500 group-has-data-[night=true]/page:text-day/80">{note}</p>}
    </div>
  );
}
