import { describe, expect, it } from "vitest";

import { calendarFile, fold, whatsAppLink } from "@/features/teaser/calendar";
import { atWallTime, clocksDiffer, daysFrom, knownZone, nextTimes, stillShown, whenText } from "@/features/teaser/times";

const words = { today: "Today", tomorrow: "Tomorrow" };

describe("good times", () => {
  it("finds the moment for a wall clock time in another zone", () => {
    expect(atWallTime("Asia/Kolkata", { year: 2026, month: 12, day: 25 }, 20).toISOString()).toBe("2026-12-25T14:30:00.000Z");
    // Summer time in New York, and the evening there is the next day in UTC.
    expect(atWallTime("America/New_York", { year: 2026, month: 7, day: 1 }, 20).toISOString()).toBe("2026-07-02T00:00:00.000Z");
    expect(atWallTime("America/New_York", { year: 2026, month: 12, day: 1 }, 20).toISOString()).toBe("2026-12-02T01:00:00.000Z");
  });

  it("offers the next three, soonest first, and all parts when none were picked", () => {
    const now = new Date("2026-12-25T13:00:00Z"); // 6:30 PM in India
    expect(nextTimes([], "Asia/Kolkata", now).map((d) => d.toISOString())).toEqual([
      "2026-12-25T14:30:00.000Z", // tonight, 8 PM
      "2026-12-26T04:30:00.000Z", // tomorrow, 10 AM
      "2026-12-26T09:30:00.000Z", // tomorrow, 3 PM
    ]);
  });

  it("offers only the picked parts, and nothing in the next half hour", () => {
    const now = new Date("2026-12-25T14:10:00Z"); // 7:40 PM in India
    expect(nextTimes(["evening"], "Asia/Kolkata", now).map((d) => d.toISOString())).toEqual([
      "2026-12-26T14:30:00.000Z",
      "2026-12-27T14:30:00.000Z",
      "2026-12-28T14:30:00.000Z",
    ]);
  });

  it("says today and tomorrow by the calendar of the one who reads it", () => {
    const now = new Date("2026-12-25T13:00:00Z");
    const at = new Date("2026-12-25T14:30:00Z");
    expect(daysFrom(now, at, "Asia/Kolkata")).toBe(0);
    // Already the next day in Tokyo.
    expect(daysFrom(new Date("2026-12-25T13:00:00Z"), new Date("2026-12-25T16:00:00Z"), "Asia/Tokyo")).toBe(1);
    expect(whenText(at, { lang: "en-IN", zone: "Asia/Kolkata", words, now })).toMatch(/^Today, 8:00\s?pm$/i);
    expect(whenText(new Date("2026-12-28T14:30:00Z"), { lang: "en-IN", zone: "Asia/Kolkata", words, now })).toMatch(/^Monday, 8:00\s?pm$/i);
  });

  it("knows when two clocks differ", () => {
    const at = new Date("2026-12-25T14:30:00Z");
    expect(clocksDiffer("Asia/Kolkata", "Asia/Calcutta", at)).toBe(false);
    expect(clocksDiffer("Asia/Kolkata", "Europe/London", at)).toBe(true);
  });

  it("keeps a zone the browser doesn't know out of the way", () => {
    expect(knownZone("Not/AZone")).toBe("Asia/Kolkata");
    expect(knownZone(null)).toBe("Asia/Kolkata");
    expect(knownZone("Europe/London")).toBe("Europe/London");
  });
});

describe("calendar file", () => {
  const file = calendarFile({
    id: "abc",
    at: new Date("2026-12-25T14:30:00Z"),
    title: "Call Nani",
    details: "Nani left you something, and the rest is on the call; really",
    url: "https://example.test/home",
    now: new Date("2026-12-25T13:00:00Z"),
  });

  it("holds one event at the right moment, with a reminder", () => {
    expect(file.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(file).toContain("DTSTART:20261225T143000Z\r\n");
    expect(file).toContain("DTEND:20261225T144500Z\r\n");
    expect(file).toContain("TRIGGER:-PT10M");
    expect(file.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("escapes what means something in the format", () => {
    expect(file).toContain("something\\, and the rest is on the call\\; really");
  });

  it("folds long lines by bytes, also in Indian scripts", () => {
    const folded = fold(`SUMMARY:${"பாட்டி".repeat(20)}`);
    for (const line of folded.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(folded.split("\r\n").map((line, i) => (i ? line.slice(1) : line)).join("")).toBe(`SUMMARY:${"பாட்டி".repeat(20)}`);
  });
});

describe("WhatsApp", () => {
  it("goes to the grandparent's number if there is one", () => {
    expect(whatsAppLink("Hi, 8 PM", "+919876543210")).toBe("https://wa.me/919876543210?text=Hi%2C%208%20PM");
    expect(whatsAppLink("Hi")).toBe("https://wa.me/?text=Hi");
  });
});

describe("how long a message stays", () => {
  const now = new Date("2026-12-27T12:00:00Z").getTime();
  const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();

  it("waits until it is heard, however long that takes", () => {
    expect(stillShown(null, now)).toBe(true);
  });

  it("stays for 3 days after it was heard, also when it was sent a week ago", () => {
    expect(stillShown(ago(0), now)).toBe(true);
    expect(stillShown(ago(2.9), now)).toBe(true);
    expect(stillShown(ago(3), now)).toBe(false);
  });
});
