import { describe, expect, it } from "vitest";
import { searchPersonOptions, findPersonByFullDetails, emptyPersonLookup, type PersonSearchField } from "./person-option-search";
const person = { id: "one", full_name: "Ahmed Ali Waafle", first_name: "Ahmed", middle_name: "Ali", last_name: "Waafle", date_of_birth: "2000-12-31", national_id: "NIRA-123", driver_license_number: "DL-456", vehicles: [{ plate_number: "ABC-789" }] };
const other = { ...person, id: "two", first_name: "Farax", full_name: "Farax Bunow Mohamed", middle_name: "Bunow", last_name: "Mohamed", national_id: "NIRA-999", driver_license_number: "DL-999", date_of_birth: "1993-01-01", vehicles: [{ plate_number: "XYZ-000" }] };
describe("person selection search", () => {
  it.each<[PersonSearchField, string]>([["first_name", "ahmed"], ["middle_name", "ali"], ["last_name", "waafle"], ["date_of_birth", "2000-12-31"], ["national_id", "NIRA-123"], ["driver_license_number", "DL-456"], ["plate_number", "ABC-789"], ["registration_number", "ABC-789"]])("finds the correct person by %s", (field, term) => {
    expect(searchPersonOptions([person, other], term, field).map((p) => p.id)).toEqual(["one"]);
  });
  it("accepts the displayed birth date", () => { expect(searchPersonOptions([person, other], "12/31/2000", "date_of_birth").map((p) => p.id)).toEqual(["one"]); });
  it("does not show people before a search", () => { expect(searchPersonOptions([person], " ")).toEqual([]); });
  it("does not match another field when a specific field is selected", () => { expect(searchPersonOptions([person], "Ali", "first_name")).toEqual([]); });
  it("returns no unrelated people", () => { expect(searchPersonOptions([person, other], "not-saved")).toEqual([]); });
});

describe("full-detail person matching", () => {
  const input = { ...emptyPersonLookup, first_name: "Ahmed", middle_name: "Ali", last_name: "Waafle", date_of_birth: "2000-12-31", identifier: "NIRA-123" };
  it("requires full name, birth date and one ID together", () => { expect(findPersonByFullDetails([person, other], input).map((p) => p.id)).toEqual(["one"]); });
  it.each(["first_name", "last_name", "date_of_birth", "identifier"] as const)("requires %s", (field) => { expect(findPersonByFullDetails([person], { ...input, [field]: "" })).toEqual([]); });
  it("requires saved middle name", () => { expect(findPersonByFullDetails([person], { ...input, middle_name: "" })).toEqual([]); });
  it("allows no middle name when none is saved", () => { expect(findPersonByFullDetails([{ ...person, middle_name: null }], { ...input, middle_name: "" }).length).toBe(1); });
  it("rejects partial names", () => { expect(findPersonByFullDetails([person], { ...input, first_name: "Ah" })).toEqual([]); });
  it("rejects an identifier from another person", () => { expect(findPersonByFullDetails([person, other], { ...input, identifier: "NIRA-999" })).toEqual([]); });
  it.each(["driver_license_number", "plate_number", "registration_number"] as const)("accepts %s with matching full details", (type) => { expect(findPersonByFullDetails([person, other], { ...input, identifier_type: type, identifier: type === "driver_license_number" ? "DL-456" : "ABC-789" }).map((p) => p.id)).toEqual(["one"]); });
});