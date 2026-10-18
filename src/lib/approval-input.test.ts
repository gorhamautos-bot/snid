import { describe, expect, it } from "vitest";
import { approvalReasonSchema } from "./approval-input";
import { canDeleteForRoles } from "./record-history";

describe("Approval requests", () => {
  it("requires a reason before profile edits or removals", () => {
    expect(approvalReasonSchema.safeParse("   ").success).toBe(false);
    expect(approvalReasonSchema.parse("  Correct an entry error  ")).toBe("Correct an entry error");
  });
  it("permits admin and manager review, not ordinary staff", () => {
    expect(canDeleteForRoles(["admin"])).toBe(true);
    expect(canDeleteForRoles(["manager"])).toBe(true);
    expect(canDeleteForRoles(["user"])).toBe(false);
  });
});