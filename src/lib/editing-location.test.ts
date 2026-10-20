import { describe, expect, it } from "vitest";
import { canEditOfficialDetails, canBrowsePeopleWithoutLookup, canDeleteProfiles } from "./editing-location";

describe("completed profile deletion location", () => {
  it("blocks Courts Dashboard profile deletion", () => expect(canDeleteProfiles("/court-dashboard", true)).toBe(false));
  it("allows authorized Registry profile deletion", () => expect(canDeleteProfiles("/people", true)).toBe(true));
  it("blocks Registry deletion without permission", () => expect(canDeleteProfiles("/people", false)).toBe(false));
  it.each(["/people/person-id", "/cases", "/explore"])("blocks profile deletion on %s", (path) => {
    expect(canDeleteProfiles(path, true)).toBe(false);
  });
});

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