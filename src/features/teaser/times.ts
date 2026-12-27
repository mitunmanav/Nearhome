import type { DayPart } from "@/lib/supabase/types";

/**
 * Times for "call later", with no library. A good time is a part of the grandparent's own day, so it
 * is worked out in their time zone and then shown in the time zone of whoever looks at it.
 */

export const dayParts: readonly DayPart[] = ["morning", "afternoon", "evening"];

/** The hour that stands for each part of the day, in the grandparent's own time zone. */
export const partHour: Record<DayPart, number> = { morning: 10, afternoon: 15, evening: 20 };

/** Nothing closer than this is offered, so there is time to get ready. */
const soonestMs = 30 * 60_000;

export const indiaZone = "Asia/Kolkata";

/** The time zone of this browser, or India if it can't say. */
export function hereZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || indiaZone;
  } catch {
    return indiaZone;
  }
}

/** A zone the browser knows, or India. A wrong name in the database must not break a page. */
export function knownZone(zone: string | null | undefined) {
  if (!zone) return indiaZone;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return zone;
  } catch {
    return indiaZone;
  }
}

type Day = { year: number; month: number; day: number };

function wallClock(zone: string, at: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second") };
}

/** The calendar day it is in that zone at that moment. */
export function dayIn(zone: string, at: Date): Day {
  const { year, month, day } = wallClock(zone, at);
  return { year, month, day };
}

/** How far the zone's clock is ahead of UTC at that moment. */
function offsetMs(zone: string, at: Date) {
  const c = wallClock(zone, at);
  return Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second) - Math.floor(at.getTime() / 1000) * 1000;
}

/** The moment when the clocks in that zone show this day and hour. Asked twice, for days when the clocks move. */
export function atWallTime(zone: string, { year, month, day }: Day, hour: number, minute = 0): Date {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const first = wall - offsetMs(zone, new Date(wall));
  return new Date(wall - offsetMs(zone, new Date(first)));
}

const plusDays = ({ year, month, day }: Day, add: number): Day => {
  const date = new Date(Date.UTC(year, month - 1, day + add));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
};

/** The next good times, soonest first. With no parts picked, every part of the day is good. */
export function nextTimes(parts: readonly DayPart[], zone: string, now = new Date(), count = 3): Date[] {
  const wanted = parts.length ? dayParts.filter((part) => parts.includes(part)) : dayParts;
  const today = dayIn(zone, now);
  const found: Date[] = [];
  for (let add = 0; add <= count && found.length < count; add++) {
    for (const part of wanted) {
      const at = atWallTime(zone, plusDays(today, add), partHour[part]);
      if (at.getTime() >= now.getTime() + soonestMs && found.length < count) found.push(at);
    }
  }
  return found;
}

/** 0 for today, 1 for tomorrow, and so on, by the calendar of that zone. */
export function daysFrom(now: Date, at: Date, zone: string) {
  const a = dayIn(zone, now);
  const b = dayIn(zone, at);
  return Math.round((Date.UTC(b.year, b.month - 1, b.day) - Date.UTC(a.year, a.month - 1, a.day)) / 86_400_000);
}

type DayWords = { today: string; tomorrow: string };

/** "Today, 8:00 PM", or the name of the day further on, in that language and zone. */
export function whenText(at: Date, { lang, zone, words, now = new Date() }: { lang: string; zone: string; words: DayWords; now?: Date }) {
  const time = new Intl.DateTimeFormat(lang, { hour: "numeric", minute: "2-digit", timeZone: zone }).format(at);
  const days = daysFrom(now, at, zone);
  const day = days === 0 ? words.today : days === 1 ? words.tomorrow : new Intl.DateTimeFormat(lang, { weekday: "long", timeZone: zone }).format(at);
  return `${day}, ${time}`;
}

/** True if the two zones show different clock times at that moment. */
export const clocksDiffer = (a: string, b: string, at: Date) => offsetMs(a, at) !== offsetMs(b, at);

/** A heard teaser stays on the family page this long, so "call later" is still there tomorrow. */
const keepHeardMs = 3 * 86_400_000;

/** One that nobody heard yet waits without an end. The three days begin when it is heard, not when it was sent. */
export const stillShown = (heardAt: string | null, now = Date.now()) => heardAt === null || now - new Date(heardAt).getTime() < keepHeardMs;
