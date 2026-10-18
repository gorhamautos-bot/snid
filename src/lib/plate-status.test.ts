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

describe("daysSincePlateExpired", () => {
  it("returns whole days elapsed since the expiry date", () => {
    expect(daysSincePlateExpired("2026-10-15", new Date("2026-10-18T12:00:00Z"))).toBe(3);
    expect(daysSincePlateExpired("2020-01-01", new Date("2026-10-18T12:00:00Z"))).toBe(2482);
  });

  it("returns null when the expiry date is today or in the future", () => {
    expect(daysSincePlateExpired("2026-10-18", new Date("2026-10-18T23:59:00Z"))).toBe(null);
    expect(daysSincePlateExpired("2027-01-01", new Date("2026-10-18T00:30:00Z"))).toBe(null);
  });

  it("returns null when there is no or unparseable expiry date", () => {
    expect(daysSincePlateExpired(null, new Date("2026-10-18T12:00:00Z"))).toBe(null);
    expect(daysSincePlateExpired("", new Date("2026-10-18T12:00:00Z"))).toBe(null);
    expect(daysSincePlateExpired("not-a-date", new Date("2026-10-18T12:00:00Z"))).toBe(null);
  });
});
