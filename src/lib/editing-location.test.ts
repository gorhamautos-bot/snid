import { describe, expect, it } from "vitest";
import { canEditOfficialDetails, canBrowsePeopleWithoutLookup } from "./editing-location";

describe("official editing location", () => {
  it("allows direct person selection on Courts Dashboard", () => {
    expect(canBrowsePeopleWithoutLookup("/court-dashboard")).toBe(true);
  });
  it.each(["/people", "/cases", "/explore"])("keeps full-detail lookup outside the dashboard on %s", (path) => {
    expect(canBrowsePeopleWithoutLookup(path)).toBe(false);
  });
  it("allows existing official details on Courts Dashboard", () => {
    expect(canEditOfficialDetails("/court-dashboard")).toBe(true);
  });
  it.each(["/people", "/people/person-id", "/search", "/cases", "/cases/case-id", "/family-events", "/explore"])("blocks existing official edits on %s", (path) => {
    expect(canEditOfficialDetails(path)).toBe(false);
  });
  it("allows initial official details in a new entry", () => {
    expect(canEditOfficialDetails("/people", true)).toBe(true);
  });
});