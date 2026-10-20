import { describe, expect, it } from "vitest";
import { changePhoneNumber, formatProfilePhone, serializePhoneEntry, splitPhoneEntry } from "./phone-entry";
describe("profile phone entry", () => {
  it("stores the Somalia example without its local trunk zero", () => {
    expect(serializePhoneEntry({ countryCode: "252", number: "0615232323" })).toBe("+252615232323");
  });
  it("formats the Somalia example with country code and local area code", () => {
    expect(formatProfilePhone("+252615232323")).toBe("+252 061 5232323");
    expect(formatProfilePhone("+12025550123")).toBe("+12025550123");
  });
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
