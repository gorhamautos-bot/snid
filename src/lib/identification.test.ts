import { describe, expect, it } from "vitest";
import { identificationExpiryFromIssued, identificationExpiryLabel, identificationFieldsSchema } from "./identification";

describe("identification dates", () => {
  it("accepts valid issued and expiry dates", () => {
    const input = { national_id_issued_date: "2025-10-18", national_id_expiry_date: "2035-10-18" };
    expect(identificationFieldsSchema.parse(input)).toEqual(input);
  });
  it("treats empty dates as null and allows omitted fields", () => {
    expect(identificationFieldsSchema.parse({ national_id_expiry_date: "" }).national_id_expiry_date).toBeNull();
    expect(identificationFieldsSchema.parse({})).toEqual({});
  });
  it("rejects invalid identification dates", () => {
    expect(identificationFieldsSchema.safeParse({ national_id_issued_date: "2026-02-30" }).success).toBe(false);
  });
});

describe("identificationExpiryFromIssued", () => {
  it("expires a NIRA ID exactly 10 years after issue", () => {
    expect(identificationExpiryFromIssued("2025-10-18", "nira")).toBe("2035-10-18");
  });
  it("expires a driver license exactly 3 years after issue", () => {
    expect(identificationExpiryFromIssued("2025-10-18", "license")).toBe("2028-10-18");
  });
  it("clamps leap-day issue dates to February 28", () => {
    expect(identificationExpiryFromIssued("2024-02-29", "license")).toBe("2027-02-28");
    expect(identificationExpiryFromIssued("2024-02-29", "nira")).toBe("2034-02-28");
  });
  it("returns null for missing or invalid issue dates", () => {
    expect(identificationExpiryFromIssued(null, "nira")).toBeNull();
    expect(identificationExpiryFromIssued("", "license")).toBeNull();
    expect(identificationExpiryFromIssued("not-a-date", "nira")).toBeNull();
  });
});

describe("identificationExpiryLabel", () => {
  it("shows how many days ago the document expired", () => {
    expect(identificationExpiryLabel("2026-10-13", new Date("2026-10-18T04:28:00Z"))).toBe("Expired 5 days ago");
  });
  it("uses singular for one day", () => {
    expect(identificationExpiryLabel("2026-10-17", new Date("2026-10-18T04:28:00Z"))).toBe("Expired 1 day ago");
  });
  it("returns null for valid or missing expiry dates", () => {
    const today = new Date("2026-10-18T04:28:00Z");
    expect(identificationExpiryLabel("2026-10-18", today)).toBeNull();
    expect(identificationExpiryLabel("2027-10-18", today)).toBeNull();
    expect(identificationExpiryLabel(null, today)).toBeNull();
  });
});
