import { describe, expect, it } from "vitest";
import { wantedLevelSchema } from "./wanted";

describe("wanted level rules", () => {
  it("accepts Level 1", () => expect(wantedLevelSchema.parse(1)).toBe(1));
  it("accepts Level 2", () => expect(wantedLevelSchema.parse(2)).toBe(2));
  it("accepts Level 3", () => expect(wantedLevelSchema.parse(3)).toBe(3));
  it("allows clearing wanted status", () => expect(wantedLevelSchema.parse(null)).toBeNull());
  it("rejects levels outside the three choices", () => {
    for (const value of [0, 4, -1, 1.5, "1"]) expect(wantedLevelSchema.safeParse(value).success).toBe(false);
  });
});