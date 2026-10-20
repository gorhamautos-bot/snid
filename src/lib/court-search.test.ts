import { describe, expect, it } from "vitest";
import { BANADIR_CITIES, filterCourtsByLocation, listCourtCases, searchCourtCases, searchCourtPeople } from "./court-search";

const record = { id: "case-1", person_name: "Ahmed Ali", case_number: "2026-123", offense: "Example offense" };
const courts = [
  { court: "Banadir", pending: [record], open: [], closed: [] },
  { court: "Karaan", pending: [], open: [{ ...record, id: "case-2" }], closed: [] },
];

describe("court case search", () => {
  it("searches person names without selecting a court", () => {
    expect(searchCourtCases(courts, "", "Ahmed").map((item) => item.id)).toEqual(["case-1", "case-2"]);
  });
  it("matches person names only within the selected court", () => {
    expect(searchCourtCases(courts, "Banadir", " ahmed ").map((item) => item.id)).toEqual(["case-1"]);
  });
  it("matches case numbers", () => {
    expect(searchCourtCases(courts, "Karaan", "2026-123").map((item) => item.id)).toEqual(["case-2"]);
  });
  it("searches by court alone", () => {
    expect(searchCourtCases(courts, "Banadir", " ").map((item) => item.id)).toEqual(["case-1"]);
  });
  it("searches case numbers without selecting a court", () => {
    expect(searchCourtCases(courts, "", "2026-123").map((item) => item.id)).toEqual(["case-1", "case-2"]);
  });
  it("shows no records when every search field is empty", () => {
    expect(searchCourtCases(courts, "", " ")).toEqual([]);
  });
  it("does not broaden an unknown court to all courts", () => {
    expect(searchCourtCases(courts, "Unknown court", "Ahmed")).toEqual([]);
  });
});
describe("combined number search", () => {
  const groups = [{ court: "Banadir", court_number: "COURT-12", pending: [{ ...record, national_id: "NIRA-13", driver_license_number: "DL-14", plate_numbers: ["REG-15"] }], open: [], closed: [] }];
  it.each(["2026-123", "NIRA-13", "DL-14", "REG-15", "COURT-12"])("finds cases by %s", (query) => { expect(searchCourtCases(groups, "", query).map((item) => item.id)).toEqual(["case-1"]); });
  it("keeps number search inside selected court", () => { expect(searchCourtCases(groups, "Karaan", "NIRA-13")).toEqual([]); });
  const people = [{ id: "one", national_id: "NIRA-13", driver_license_number: "DL-14", vehicles: [{ plate_number: "REG-15" }] }, { id: "two", national_id: "NIRA-99", driver_license_number: null, vehicles: [] }];
  it.each(["NIRA-13", "DL-14", "REG-15"])("finds people without cases by %s", (query) => { expect(searchCourtPeople(people, query).map((p) => p.id)).toEqual(["one"]); });
  it("does not return people for empty or unrelated searches", () => { expect(searchCourtPeople(people, "")).toEqual([]); expect(searchCourtPeople(people, "unknown")).toEqual([]); });
});
describe("state and city location filter", () => {
  const groups = [{ court: "banadir" }, { court: "Karaan" }, { court: "Hodan" }, { court: "Sooqa xoolaha" }];
  it("lists each Banadir city once", () => {
    expect(new Set(BANADIR_CITIES.map((name) => name.toLowerCase())).size).toBe(BANADIR_CITIES.length);
  });
  it("shows everything when no state or city is selected", () => {
    expect(filterCourtsByLocation(groups, "", "")).toHaveLength(4);
  });
  it("shows only the selected city, ignoring letter case", () => {
    expect(filterCourtsByLocation(groups, "Banadir", "Karaan").map((g) => g.court)).toEqual(["Karaan"]);
  });
  it("shows the state and all its cities when only the state is selected", () => {
    expect(filterCourtsByLocation(groups, "Banadir", "").map((g) => g.court)).toEqual(["banadir", "Karaan", "Hodan"]);
  });
  it("shows nothing for a city outside the saved records", () => {
    expect(filterCourtsByLocation(groups, "Banadir", "Waberi")).toEqual([]);
  });
  it("lists every case in the selected location without a typed search", () => {
    const selected = filterCourtsByLocation(courts, "Banadir", "");
    expect(listCourtCases(selected).map((item) => item.id)).toEqual(["case-1", "case-2"]);
    expect(listCourtCases(filterCourtsByLocation(courts, "Banadir", "Karaan")).map((item) => item.id)).toEqual(["case-2"]);
  });
});
