import { describe, expect, it } from "vitest";
import { omitUndefined, plateExpiryFromRenewal, vehicleFieldsSchema } from "./vehicle-input";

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
describe("omitUndefined", () => {
  it("drops keys the caller never sent so partial updates cannot erase saved columns", () => {
    const parsed = vehicleFieldsSchema.parse({ make: "Toyota" });
    // the schema keeps omitted fields undefined...
    expect(parsed.jurisdiction).toBeUndefined();
    expect(parsed.case_number).toBeUndefined();
    // ...but a partial update payload must not contain them at all
    const payload = omitUndefined({ make: "Toyota", jurisdiction: undefined, case_number: undefined });
    expect(payload).toEqual({ make: "Toyota" });
    expect("jurisdiction" in payload).toBe(false);
    expect("case_number" in payload).toBe(false);
  });
  it("keeps values that were explicitly provided, including nulls", () => {
    expect(omitUndefined({ make: "Toyota", jurisdiction: null, case_number: "2026-03-0001" }))
      .toEqual({ make: "Toyota", jurisdiction: null, case_number: "2026-03-0001" });
  });
});
