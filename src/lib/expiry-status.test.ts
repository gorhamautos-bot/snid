import { describe, expect, it } from "vitest";
import { expiryStatus } from "./expiry-status";

describe("plate, NIRA and license expiry countdowns", () => {
  const today = new Date("2026-10-18T23:59:00Z");
  it("starts expiring-soon notices at 30 days, not 31", () => {
    expect(expiryStatus("2026-11-17", today)).toEqual({ state: "soon", days: 30 });
    expect(expiryStatus("2026-11-18", today)).toEqual({ state: "valid", days: 31 });
  });
  it("counts down to zero on expiry day", () => {
    expect(expiryStatus("2026-10-19", today)).toEqual({ state: "soon", days: 1 });
    expect(expiryStatus("2026-10-18", today)).toEqual({ state: "soon", days: 0 });
  });
  it("retains days overdue for an expired item", () => {
    expect(expiryStatus("2026-10-13", today)).toEqual({ state: "expired", days: -5 });
  });
  it("does not claim missing or invalid dates are valid", () => {
    expect(expiryStatus(null, today)).toEqual({ state: "unknown", days: null });
    expect(expiryStatus("2026-02-30", today)).toEqual({ state: "unknown", days: null });
  });
});