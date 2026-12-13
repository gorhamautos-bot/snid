import { describe, expect, it } from "vitest";
import { personAge, summarizePeopleAges } from "./person-age";

describe("personAge", () => {
  it("counts completed years before and on the birthday", () => {
    expect(personAge("2000-12-13", null, new Date("2026-12-12T12:00:00Z"))).toBe(25);
    expect(personAge("2000-12-13", null, new Date("2026-12-13T12:00:00Z"))).toBe(26);
  });
  it("uses the saved death date", () => {
    expect(personAge("2000-12-13", "2020-12-12", new Date("2026-12-13"))).toBe(19);
  });
  it("does not invent ages for missing, invalid or future dates", () => {
    for (const date of [null, "", "invalid", "2000-02-30", "2030-01-01"]) {
      expect(personAge(date, null, new Date("2026-12-13"))).toBeNull();
    }
    expect(personAge("2000-01-01", "invalid")).toBeNull();
    expect(personAge("2000-01-01", "1999-12-31")).toBeNull();
  });
  it("handles leap-day birthdays by completed calendar years", () => {
    expect(personAge("2000-02-29", null, new Date("2026-02-28"))).toBe(25);
    expect(personAge("2000-02-29", null, new Date("2026-03-01"))).toBe(26);
  });
});

describe("summarizePeopleAges", () => {
  it("counts all people but excludes unknown ages from the range", () => {
    expect(summarizePeopleAges([
      { date_of_birth: "2000-12-13", date_of_death: null },
      { date_of_birth: "1980-01-01", date_of_death: null },
      { date_of_birth: null, date_of_death: null },
    ], new Date("2026-12-13"))).toEqual({ total: 3, unknown: 1, youngest: 26, oldest: 46 });
  });
  it("does not invent an age range for an empty registry", () => {
    expect(summarizePeopleAges([])).toEqual({ total: 0, unknown: 0, youngest: null, oldest: null });
  });
});