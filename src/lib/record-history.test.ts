import { describe, expect, it } from "vitest";
import { canDeleteForRoles, changedFields } from "./record-history";

describe("record permissions", () => {
  it("allows admins to delete", () => expect(canDeleteForRoles(["admin"])).toBe(true));
  it("allows managers to delete", () => expect(canDeleteForRoles(["manager"])).toBe(true));
  it("does not allow other staff to delete", () => expect(canDeleteForRoles(["user"])).toBe(false));
  it("does not allow visitors to delete", () => expect(canDeleteForRoles([])).toBe(false));
});
describe("change history", () => {
  it("retains before and after values for a criminal record edit", () => {
    expect(changedFields({ offense: "Theft", status: "PENDING" }, { offense: "Theft", status: "OPEN" }))
      .toEqual([{ field: "status", before: "PENDING", after: "OPEN" }]);
  });
  it("retains before and after values for a vehicle edit", () => {
    expect(changedFields({ plate_number: "ABC-123" }, { plate_number: "ABC-124" }))
      .toEqual([{ field: "plate_number", before: "ABC-123", after: "ABC-124" }]);
  });
});