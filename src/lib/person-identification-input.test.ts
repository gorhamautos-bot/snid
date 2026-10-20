import { describe, expect, it } from "vitest";
import { personIdentificationInputSchema, personIdentificationUpdate } from "./person-identification-input";
const id = "00000000-0000-4000-8000-000000000001";
describe("saved person identification", () => {
  it("saves NIRA and its ten-year expiry without replacing the license", () => {
    expect(personIdentificationUpdate(personIdentificationInputSchema.parse({ id, type: "nira", number: " NIRA-123456 ", issued: "2026-10-20" }))).toEqual({ national_id: "NIRA-123456", national_id_issued_date: "2026-10-20", national_id_expiry_date: "2036-10-20" });
  });
  it("saves license and its three-year expiry without replacing NIRA", () => {
    expect(personIdentificationUpdate(personIdentificationInputSchema.parse({ id, type: "license", number: "DL-123456", issued: "2026-10-20" }))).toEqual({ driver_license_number: "DL-123456", driver_license_issued_date: "2026-10-20", driver_license_expiry_date: "2029-10-20" });
  });
  it("requires a number, selected type and valid date", () => {
    expect(personIdentificationInputSchema.safeParse({ id, type: "", number: "1234", issued: "2026-10-20" }).success).toBe(false);
    expect(personIdentificationInputSchema.safeParse({ id, type: "nira", number: " ", issued: "" }).success).toBe(false);
    expect(personIdentificationInputSchema.safeParse({ id, type: "nira", number: "1234", issued: "2026-02-30" }).success).toBe(false);
  });
});