import { describe, expect, it } from "vitest";
import { filterByPersonStatus, personStatus, personStatusSchema } from "./person-status";

const people = [
  { id: "a", person_status: "active" },
  { id: "d", person_status: "deceased" },
  { id: "u", person_status: "unknown" },
];
const cases = people.map((person) => ({ id: `case-${person.id}`, person_id: person.id, person_status: person.person_status }));

describe("person status", () => {
  it("accepts active, deceased and unknown only", () => {
    for (const status of ["active", "deceased", "unknown"]) expect(personStatusSchema.parse(status)).toBe(status);
    expect(personStatusSchema.safeParse("pending").success).toBe(false);
    expect(personStatusSchema.safeParse("").success).toBe(false);
  });
  for (const [status, id] of [["active", "a"], ["deceased", "d"], ["unknown", "u"]] as const) {
    it(`filters people and linked cases to ${status}`, () => {
      expect(filterByPersonStatus(people, status).map((p) => p.id)).toEqual([id]);
      expect(filterByPersonStatus(cases, status).map((c) => c.person_id)).toEqual([id]);
    });
  }
  it("All retains every person and case", () => {
    expect(filterByPersonStatus(people, "all")).toHaveLength(3);
    expect(filterByPersonStatus(cases, "all")).toHaveLength(3);
  });
  it("does not presume unrecorded people are active", () => {
    expect(personStatus(null)).toBe("unknown");
    expect(filterByPersonStatus([{ id: "legacy", person_status: null }], "active")).toEqual([]);
  });
});