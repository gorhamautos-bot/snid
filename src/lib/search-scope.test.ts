import { describe, expect, it } from "vitest";
import { mergeVehicleOwners, parseSearchScope, scopeSearchResults, type OwnerPerson } from "./search-scope";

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

describe("mergeVehicleOwners", () => {
  const owner: OwnerPerson = { id: "p1", full_name: "Owner Person", city: null, national_id: null, wanted_level: null, photo_path: null };
  const other: OwnerPerson = { id: "p2", full_name: "Unrelated Person", city: null, national_id: null, wanted_level: null, photo_path: null };

  it("adds the owner of a plate match to the people results", () => {
    expect(mergeVehicleOwners([], [{ person_id: "p1" }], [owner, other])).toEqual([owner]);
  });

  it("keeps people already matched and skips owners without a matched vehicle", () => {
    expect(mergeVehicleOwners([owner], [{ person_id: "p2" }], [owner, other])).toEqual([owner]);
  });

  it("returns people unchanged when no vehicle matched", () => {
    expect(mergeVehicleOwners([owner], [], [other])).toEqual([owner]);
  });
});