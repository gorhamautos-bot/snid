import { describe, expect, it } from "vitest";
import { wantedLevelSchema, wantedClass, wantedLabel } from "./wanted";

describe("wanted level rules", () => {
  it("accepts Levels 1 through 5", () => {
    for (const value of [1, 2, 3, 4, 5]) expect(wantedLevelSchema.parse(value)).toBe(value);
  });
  it("allows clearing wanted status", () => expect(wantedLevelSchema.parse(null)).toBeNull());
  it("rejects levels outside the five choices", () => {
    for (const value of [0, 6, -1, 1.5, "1"]) expect(wantedLevelSchema.safeParse(value).success).toBe(false);
  });
  it("labels and colors every level, none otherwise", () => {
    for (const value of [1, 2, 3, 4, 5]) {
      expect(wantedLabel(value)).toBe(`Wanted · Level ${value}`);
      expect(wantedClass(value)).toBe(`wanted-level-${value}`);
    }
    expect(wantedLabel(null)).toBe("Not wanted");
    expect(wantedClass(6)).toBe("");
  });
});
