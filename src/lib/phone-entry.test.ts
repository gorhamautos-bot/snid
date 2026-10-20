import { describe, expect, it } from "vitest";
import { changePhoneNumber, serializePhoneEntry, splitPhoneEntry } from "./phone-entry";
describe("profile phone entry", () => {
  it("chooses Somalia for a leading 0", () => {
    expect(changePhoneNumber({ countryCode: "+1", number: "" }, "0612345678").countryCode).toBe("+252");
  });
  it("removes the leading 0 from saved Somalia numbers", () => {
    expect(serializePhoneEntry({ countryCode: "+252", number: "0612345678" })).toBe("+252612345678");
  });
  it("requires a manual country code for other numbers", () => {
    expect(() => serializePhoneEntry(changePhoneNumber({ countryCode: "", number: "" }, "2025550123"))).toThrow("country code");
  });
  it("saves a manually entered country code", () => {
    expect(serializePhoneEntry({ countryCode: "+1", number: "2025550123" })).toBe("+12025550123");
  });
  it("splits international phone numbers for editing", () => {
    expect(splitPhoneEntry("+252612345678")).toEqual({ countryCode: "+252", number: "612345678" });
  });
  it("retains legacy local text until edited", () => {
    expect(splitPhoneEntry("016-234467")).toEqual({ countryCode: "+252", number: "016-234467" });
  });
  it("allows optional blank phones", () => {
    expect(serializePhoneEntry({ countryCode: "", number: "" })).toBe("");
  });
});
