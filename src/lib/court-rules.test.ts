import { describe, expect, it } from "vitest";
import { checkCaseAgainstCourts, docValidity } from "./people.functions";

const courts = [{ name: "Banadir Regional Court", case_prefix: "MOG-" }];

describe("court validation", () => {
  it("rejects a court not in the list", () => {
    expect(checkCaseAgainstCourts(courts, "Fake Court", null)).toMatch(/not in the court list/);
  });
  it("rejects a case number with the wrong prefix", () => {
    expect(checkCaseAgainstCourts(courts, "Banadir Regional Court", "HGA-1")).toMatch(/must start with "MOG-"/);
  });
  it("accepts a matching prefix", () => {
    expect(checkCaseAgainstCourts(courts, "Banadir Regional Court", "MOG-2026-1")).toBeNull();
  });
  it("requires a court when a case number is given", () => {
    expect(checkCaseAgainstCourts(courts, null, "MOG-1")).not.toBeNull();
  });
});

describe("court document validity", () => {
  it("counts expired and valid court documents", () => {
    const r = docValidity(
      [
        { document_type: "Court document", expiry_date: "2026-01-01" },
        { document_type: "Court document", expiry_date: "2027-01-01" },
        { document_type: "Court document", expiry_date: null },
        { document_type: "Police report", expiry_date: "2020-01-01" },
      ],
      "2026-10-11",
    );
    expect(r).toEqual({ document_count: 4, court_valid: 2, court_expired: 1 });
  });
});
