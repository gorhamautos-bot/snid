import { describe, expect, it } from "vitest";
import { searchCriminalRecords } from "./record-search";

const records = [
  { id: "r1", offense: "Burglary", case_number: "2026-03-0006", jurisdiction: "Banadir", person_name: "Ahmed Ali" },
  { id: "r2", offense: "Theft", case_number: "2015-10-0003", jurisdiction: "Karaan", person_name: "Ahmed Ali" },
  { id: "r3", offense: "Fraud", case_number: null, jurisdiction: null, person_name: "Ahmed Ali" },
];

describe("criminal record search", () => {
  it("returns all records when nothing is entered", () => {
    expect(searchCriminalRecords(records, "", " ")).toEqual(records);
  });
  it("filters by court name alone", () => {
    expect(searchCriminalRecords(records, "Banadir", "").map((r) => r.id)).toEqual(["r1"]);
  });
  it("does not broaden an unknown court to all records", () => {
    expect(searchCriminalRecords(records, "Unknown court", "Ahmed")).toEqual([]);
  });
  it("matches case numbers without selecting a court", () => {
    expect(searchCriminalRecords(records, "", "0003").map((r) => r.id)).toEqual(["r2"]);
  });
  it("matches person names without selecting a court", () => {
    expect(searchCriminalRecords(records, "", "ahmed").map((r) => r.id)).toEqual(["r1", "r2", "r3"]);
  });
  it("matches offense text", () => {
    expect(searchCriminalRecords(records, "", "fraud").map((r) => r.id)).toEqual(["r3"]);
  });
  it("combines court and term, and ignores surrounding spaces", () => {
    expect(searchCriminalRecords(records, " Karaan ", " theft ").map((r) => r.id)).toEqual(["r2"]);
    expect(searchCriminalRecords(records, "Karaan", "Burglary")).toEqual([]);
  });
  it("keeps records without a court when no court is selected", () => {
    expect(searchCriminalRecords(records, "", "fraud").map((r) => r.id)).toEqual(["r3"]);
  });
});
