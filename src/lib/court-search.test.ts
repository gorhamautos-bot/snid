import { describe, expect, it } from "vitest";
import { searchCourtCases } from "./court-search";

const record = { id: "case-1", person_name: "Ahmed Ali", case_number: "2026-123", offense: "Example offense" };
const courts = [
  { court: "Banadir", pending: [record], open: [], closed: [] },
  { court: "Karaan", pending: [], open: [{ ...record, id: "case-2" }], closed: [] },
];

describe("court case search", () => {
  it("requires a court selection", () => {
    expect(searchCourtCases(courts, "", "Ahmed")).toEqual([]);
  });
  it("matches person names only within the selected court", () => {
    expect(searchCourtCases(courts, "Banadir", " ahmed ").map((item) => item.id)).toEqual(["case-1"]);
  });
  it("matches case numbers", () => {
    expect(searchCourtCases(courts, "Karaan", "2026-123").map((item) => item.id)).toEqual(["case-2"]);
  });
  it("shows no records without a search term", () => {
    expect(searchCourtCases(courts, "Banadir", " ")).toEqual([]);
  });
});