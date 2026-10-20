import { describe, expect, it } from "vitest";
import { searchPersonOptions, type PersonSearchField } from "./person-option-search";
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