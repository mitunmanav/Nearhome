import { describe, expect, it } from "vitest";

import { readPhone, showPhone } from "@/features/call/phone-number";

describe("a phone number as people type it", () => {
  it.each(["98765 43210", "098765-43210", "+91 98765 43210", "0091 9876543210", "919876543210", " (+91) 98765\u201143210 "])("reads %j as Indian", (typed) => {
    expect(readPhone(typed)).toBe("+919876543210");
  });

  it("reads a landline and other countries", () => {
    expect(readPhone("080 2345 6789")).toBe("+918023456789");
    expect(readPhone("+1 (415) 555-0132")).toBe("+14155550132");
    expect(readPhone("0044 20 7946 0018")).toBe("+442079460018");
  });

  it.each(["", "Nani", "12345", "98765 4321", "+91 98765 4321", "+91 98765 432101", "+0 1234 5678", "9876543210;ext=1", "98765x43210", "+12345678901234567"])("refuses %j", (typed) => {
    expect(readPhone(typed)).toBeNull();
  });

  it("shows an Indian number with gaps, and reads it back", () => {
    expect(showPhone("+919876543210")).toBe("+91\u00a098765\u00a043210");
    expect(readPhone(showPhone("+919876543210"))).toBe("+919876543210");
    expect(showPhone("+14155550132")).toBe("+14155550132");
  });
});
