/**
 * An "Add to my calendar" file, made in the browser. The phone's own calendar then reminds the
 * parent, so Nearhome needs no alerts of its own and reads nobody's calendar.
 */

type Event = { id: string; at: Date; minutes?: number; title: string; details: string; url: string; now?: Date };

const stamp = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Commas, semicolons and line breaks mean something in this format. */
const escape = (text: string) => text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Lines may be 75 bytes long at most. A longer one goes on after a line break and a space. */
export function fold(line: string) {
  const bytes = (text: string) => new TextEncoder().encode(text).length;
  const out: string[] = [];
  let current = "";
  for (const letter of line) {
    if (bytes(current + letter) > (out.length ? 74 : 75)) {
      out.push(current);
      current = "";
    }
    current += letter;
  }
  out.push(current);
  return out.join("\r\n ");
}

export function calendarFile({ id, at, minutes = 15, title, details, url, now = new Date() }: Event) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nearhome//Call later//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${id}@nearhome`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(at)}`,
    `DTEND:${stamp(new Date(at.getTime() + minutes * 60_000))}`,
    `SUMMARY:${escape(title)}`,
    `DESCRIPTION:${escape(details)}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(title)}`,
    "TRIGGER:-PT10M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Saves the file on the phone. Phones then offer to add it to their calendar. */
export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A WhatsApp message, to the grandparent's number if the family added one. */
export function whatsAppLink(text: string, number?: string | null) {
  return `https://wa.me/${number ? number.replace(/^\+/, "") : ""}?text=${encodeURIComponent(text)}`;
}
