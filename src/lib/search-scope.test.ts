import { describe, expect, it } from "vitest";
import { parseSearchScope, scopeSearchResults } from "./search-scope";

const results = { people: ["person"], cases: ["case"], vehicles: ["vehicle"], documents: ["document"], reports: ["report"], tickets: ["ticket"] };
describe("search categories", () => {
  it("shows only police reports in the police reports category", () => {
    expect(scopeSearchResults(results, "reports")).toEqual({ people: [], cases: [], vehicles: [], documents: [], reports: ["report"], tickets: [] });
  });
  it("shows only tickets in the tickets category", () => {
    expect(scopeSearchResults(results, "tickets")).toEqual({ people: [], cases: [], vehicles: [], documents: [], reports: [], tickets: ["ticket"] });
  });
  it("retains all matching records for all records", () => {
    expect(scopeSearchResults(results, "all")).toEqual(results);
  });
  it("accepts added categories and safely defaults unknown ones", () => {
    expect(parseSearchScope("reports")).toBe("reports");
    expect(parseSearchScope("tickets")).toBe("tickets");
    expect(parseSearchScope("invalid")).toBe("all");
  });
});