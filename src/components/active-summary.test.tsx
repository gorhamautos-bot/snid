import { describe, expect, it } from "vitest";
import { isActiveCase } from "@/components/active-summary";

describe("isActiveCase", () => {
  it("treats closed cases as not active regardless of casing or spacing", () => {
    expect(isActiveCase("CLOSED")).toBe(false);
    expect(isActiveCase("closed")).toBe(false);
    expect(isActiveCase(" Closed ")).toBe(false);
  });

  it("treats open, pending, under investigation and reopened cases as active", () => {
    expect(isActiveCase("OPEN")).toBe(true);
    expect(isActiveCase("PENDING")).toBe(true);
    expect(isActiveCase("Under investigation")).toBe(true);
    expect(isActiveCase("Reopened")).toBe(true);
  });

  it("treats missing status as active because the case was never closed", () => {
    expect(isActiveCase(null)).toBe(true);
    expect(isActiveCase("")).toBe(true);
  });
});
