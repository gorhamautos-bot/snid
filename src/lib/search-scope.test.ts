import { describe, expect, it } from "vitest";
import { mergeVehicleOwners, parseSearchScope, scopeSearchResults, type OwnerPerson } from "./search-scope";

const results = { people: ["person"], cases: ["case"], vehicles: ["vehicle"], documents: ["document"], reports: ["report"], tickets: ["ticket"], warnings: ["warning"] };
describe("search categories", () => {
  it("shows only police reports in the police reports category", () => {
    expect(scopeSearchResults(results, "reports")).toEqual({ people: [], cases: [], vehicles: [], documents: [], reports: ["report"], tickets: [], warnings: [] });
  });
  it("shows only tickets in the tickets category", () => {
    expect(scopeSearchResults(results, "tickets")).toEqual({ people: [], cases: [], vehicles: [], documents: [], reports: [], tickets: ["ticket"], warnings: [] });
  });
  it("shows only police warnings in the police warnings category", () => {
    expect(scopeSearchResults(results, "warnings")).toEqual({ people: [], cases: [], vehicles: [], documents: [], reports: [], tickets: [], warnings: ["warning"] });
  });
  it("retains all matching records for all records", () => {
    expect(scopeSearchResults(results, "all")).toEqual(results);
  });
  it("accepts added categories and safely defaults unknown ones", () => {
    expect(parseSearchScope("reports")).toBe("reports");
    expect(parseSearchScope("tickets")).toBe("tickets");
    expect(parseSearchScope("warnings")).toBe("warnings");
    expect(parseSearchScope("invalid")).toBe("all");
  });
});

describe("mergeVehicleOwners", () => {
  const owner: OwnerPerson = { id: "p1", full_name: "Owner Person", city: null, national_id: null, wanted_level: null, photo_path: null };
  const other: OwnerPerson = { id: "p2", full_name: "Unrelated Person", city: null, national_id: null, wanted_level: null, photo_path: null };

  it("adds the owner of a plate match to the people results", () => {
    expect(mergeVehicleOwners([], [{ person_id: "p1" }], [owner, other])).toEqual([owner]);
  });

  it("adds owners of matched vehicles alongside already matched people", () => {
    expect(mergeVehicleOwners([owner], [{ person_id: "p2" }], [owner, other])).toEqual([owner, other]);
  });

  it("returns people unchanged when no vehicle matched", () => {
    expect(mergeVehicleOwners([owner], [], [other])).toEqual([owner]);
  });
  it("preserves the matched owner's wanted level, tickets and criminal history", () => {
    const detailed = { ...owner, wanted_level: 1, traffic_tickets: [{ id: "t1", status: "unpaid" }], criminal_records: [{ id: "c1", status: "CLOSED" }] };
    expect(mergeVehicleOwners([], [{ person_id: "p1" }], [detailed, { ...detailed, id: "p2" }])).toEqual([detailed]);
  });
});