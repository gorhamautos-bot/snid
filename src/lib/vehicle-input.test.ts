import { describe, expect, it } from "vitest";
import { vehicleFieldsSchema } from "./vehicle-input";

describe("vehicle plate dates", () => {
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