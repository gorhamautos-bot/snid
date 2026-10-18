import { describe, expect, it } from "vitest";
import { identificationExpiryLabel, identificationFieldsSchema } from "./identification";

describe("identification dates", () => {
  it("accepts and retains ID and license issued and expiry dates", () => {
    const input = { national_id_issued_date: "2025-10-18", national_id_expiry_date: "2026-10-13", driver_license_number: "DL-123", driver_license_issued_date: "2024-02-29", driver_license_expiry_date: "2027-02-28" };
    expect(identificationFieldsSchema.parse(input)).toEqual(input);
  });
  it("allows blank dates on existing and future records", () => {
    expect(identificationFieldsSchema.parse({ national_id_expiry_date: "" }).national_id_expiry_date).toBeNull();
    expect(identificationFieldsSchema.parse({})).toEqual({});
  });
  it("rejects invalid identification dates", () => {
    expect(identificationFieldsSchema.safeParse({ driver_license_issued_date: "2026-02-30" }).success).toBe(false);
  });
  it("shows the exact number of expired days", () => {
    expect(identificationExpiryLabel("2026-10-13", new Date("2026-10-18T04:28:00Z"))).toBe("Expired 5 days ago");
  });
  it("shows singular days", () => {
    expect(identificationExpiryLabel("2026-10-17", new Date("2026-10-18T04:28:00Z"))).toBe("Expired 1 day ago");
  });
  it("does not mark unexpired or missing dates expired", () => {
    const today = new Date("2026-10-18T04:28:00Z");
    expect(identificationExpiryLabel("2026-10-18", today)).toBeNull();
    expect(identificationExpiryLabel("2027-10-18", today)).toBeNull();
    expect(identificationExpiryLabel(null, today)).toBeNull();
  });
});