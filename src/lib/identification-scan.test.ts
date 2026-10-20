import { describe, expect, it } from "vitest";
import { extractIdentificationCandidates, matchesScannedIdentifier } from "./identification-scan";

describe("identification scan search", () => {
  const person = { national_id: "NIRA-123456", driver_license_number: "DL-987654" };
  it("matches the complete NIRA number with scanned spaces", () => {
    expect(matchesScannedIdentifier(person, "national_id", "NIRA 123456")).toBe(true);
    expect(matchesScannedIdentifier(person, "national_id", "123456")).toBe(false);
  });
  it("matches the license only in the selected identification field", () => {
    expect(matchesScannedIdentifier(person, "driver_license_number", "dl987654")).toBe(true);
    expect(matchesScannedIdentifier(person, "national_id", "DL-987654")).toBe(false);
  });
  it("never matches empty or missing identification", () => {
    expect(matchesScannedIdentifier(person, "national_id", " ")).toBe(false);
    expect(matchesScannedIdentifier({}, "national_id", "123456")).toBe(false);
  });
  it("extracts labelled NIRA and license numbers for review", () => {
    expect(extractIdentificationCandidates("ID Number: NIRA-123456\nName: Example")[0]).toBe("NIRA-123456");
    expect(extractIdentificationCandidates("Driver License No: DL-987654\nDOB: 2000-01-01")[0]).toBe("DL-987654");
    expect(extractIdentificationCandidates("Name: Example")).toEqual([]);
  });
});