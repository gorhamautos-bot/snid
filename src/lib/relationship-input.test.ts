import { describe, expect, it } from "vitest";
import { relationshipInputSchema } from "./relationship-input";

describe("saved marriage edits", () => {
  it("accepts updated marriage and divorce dates without deleting the relationship", () => {
    const result = relationshipInputSchema.parse({ person_id: "b2422b2b-4567-48ad-920b-6a9e3047323b", related_person_id: "ebf13dce-9b6c-479b-9842-054ab01536a6", relationship: "wife", marriage_date: "2020-04-12", divorce_date: "2025-03-01" });
    expect(result.marriage_date).toBe("2020-04-12");
    expect(result.divorce_date).toBe("2025-03-01");
  });
  it("allows clearing saved marriage dates", () => {
    const result = relationshipInputSchema.parse({ person_id: "b2422b2b-4567-48ad-920b-6a9e3047323b", related_person_id: "ebf13dce-9b6c-479b-9842-054ab01536a6", relationship: "husband", marriage_date: "", divorce_date: "" });
    expect(result.marriage_date).toBeNull();
    expect(result.divorce_date).toBeNull();
  });
});