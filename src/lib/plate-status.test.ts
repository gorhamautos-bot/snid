import { describe, expect, it } from "vitest";
import { daysSincePlateExpired, isPlateExpired } from "./plate-status";

describe("isPlateExpired", () => {
  it("returns true when the expiry date is in the past", () => {
    expect(isPlateExpired("2020-01-01", new Date("2026-10-18T12:00:00Z"))).toBe(true);
  });

  it("returns false when the expiry date is today", () => {
    expect(isPlateExpired("2026-10-18", new Date("2026-10-18T23:59:00Z"))).toBe(false);
  });

  it("returns false when the expiry date is in the future", () => {
    expect(isPlateExpired("2027-01-01", new Date("2026-10-18T00:30:00Z"))).toBe(false);
  });

  it("returns false when there is no expiry date", () => {
    expect(isPlateExpired(null, new Date("2026-10-18T12:00:00Z"))).toBe(false);
    expect(isPlateExpired("", new Date("2026-10-18T12:00:00Z"))).toBe(false);
  });

  it("returns false for an unparseable date", () => {
    expect(isPlateExpired("not-a-date", new Date("2026-10-18T12:00:00Z"))).toBe(false);
  });
});
