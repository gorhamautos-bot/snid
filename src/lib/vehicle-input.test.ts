import { describe, expect, it } from "vitest";
import { plateExpiryFromRenewal, vehicleFieldsSchema } from "./vehicle-input";

describe("vehicle plate dates", () => {
  it("expires exactly one calendar year after renewal", () => {
    expect(plateExpiryFromRenewal("2026-10-18")).toBe("2027-10-18");
    expect(plateExpiryFromRenewal("2025-12-31")).toBe("2026-12-31");
  });
  it("clamps leap-day renewal to February 28 in the next year", () => {
    expect(plateExpiryFromRenewal("2024-02-29")).toBe("2025-02-28");
  });
  it("never invents an expiry when the renewal date is missing or invalid", () => {
    expect(plateExpiryFromRenewal(null)).toBeNull();
    expect(plateExpiryFromRenewal("")).toBeNull();
    expect(plateExpiryFromRenewal("2026-02-30")).toBeNull();
  });
  it("saves separate renewal and expiry dates", () => {
    expect(vehicleFieldsSchema.parse({ plate_renew_date: "2026-10-18", plate_expiry_date: "2027-10-18" }))
      .toMatchObject({ plate_renew_date: "2026-10-18", plate_expiry_date: "2027-10-18" });
  });
  it("allows existing and future vehicles without entered dates", () => {
    expect(vehicleFieldsSchema.parse({ plate_renew_date: "", plate_expiry_date: "" }))
      .toMatchObject({ plate_renew_date: null, plate_expiry_date: null });
    expect(vehicleFieldsSchema.parse({}).plate_renew_date).toBeUndefined();
  });
  it("rejects invalid calendar dates", () => {
    expect(vehicleFieldsSchema.safeParse({ plate_renew_date: "2026-02-30" }).success).toBe(false);
    expect(vehicleFieldsSchema.safeParse({ plate_expiry_date: "not a date" }).success).toBe(false);
  });
});