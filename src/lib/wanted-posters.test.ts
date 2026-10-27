import { describe, expect, it } from "vitest";
import { filterWantedPosters, emptyWantedFilters, posterAge, type PublicWantedPoster } from "./wanted-posters";

const NOW = new Date("2026-10-27T00:00:00Z");

function poster(overrides: Partial<PublicWantedPoster>): PublicWantedPoster {
  return {
    id: "p1",
    poster_number: "WP-20261027-000001",
    category: "Wanted person",
    issuing_department: "Somali Police Force",
    summary: "Wanted for questioning.",
    published_at: "2026-10-01T00:00:00Z",
    last_verified_at: "2026-10-20T00:00:00Z",
    person_id: "person-1",
    full_name: "Ahmed Ali Hassan",
    first_name: "Ahmed",
    middle_name: "Ali",
    last_name: "Hassan",
    photo_path: null,
    wanted_level: 3,
    city: "Hodan",
    birth_year: 1990,
    case_numbers: ["BAN-2026-0101"],
    offenses: ["Theft"],
    case_statuses: ["OPEN"],
    plate_numbers: ["IAS-2325"],
    ...overrides,
  };
}

const filters = (overrides: Partial<typeof emptyWantedFilters>) => ({ ...emptyWantedFilters, ...overrides });

describe("wanted poster search", () => {
  const posters = [
    poster({ id: "a" }),
    poster({ id: "b", poster_number: "WP-20261027-000002", full_name: "Fadumo Warsame", city: "Karaan", birth_year: 2000, case_numbers: ["BAN-2025-0007"], case_statuses: ["CLOSED"], plate_numbers: ["XYZ-900"], category: "Missing person" }),
  ];

  it("matches a partial name", () => {
    expect(filterWantedPosters(posters, filters({ q: "hassan" }), NOW).map((p) => p.id)).toEqual(["a"]);
  });

  it("matches a poster number", () => {
    expect(filterWantedPosters(posters, filters({ q: "WP-20261027-000001" }), NOW).map((p) => p.id)).toEqual(["a"]);
  });

  it("matches a case number", () => {
    expect(filterWantedPosters(posters, filters({ q: "BAN-2025-0007" }), NOW).map((p) => p.id)).toEqual(["b"]);
  });

  it("filters by age range and excludes unknown ages", () => {
    expect(filterWantedPosters(posters, filters({ minAge: "30", maxAge: "40" }), NOW).map((p) => p.id)).toEqual(["a"]);
    const noDob = [poster({ id: "c", birth_year: null })];
    expect(filterWantedPosters(noDob, filters({ minAge: "18" }), NOW)).toEqual([]);
  });

  it("filters by city, category, case status and plate", () => {
    expect(filterWantedPosters(posters, filters({ city: "kara" }), NOW).map((p) => p.id)).toEqual(["b"]);
    expect(filterWantedPosters(posters, filters({ category: "Missing person" }), NOW).map((p) => p.id)).toEqual(["b"]);
    expect(filterWantedPosters(posters, filters({ caseStatus: "OPEN" }), NOW).map((p) => p.id)).toEqual(["a"]);
    expect(filterWantedPosters(posters, filters({ plate: "xyz-900" }), NOW).map((p) => p.id)).toEqual(["b"]);
  });

  it("filters by published date range", () => {
    const old = poster({ id: "d", published_at: "2025-01-15T00:00:00Z" });
    expect(filterWantedPosters([old], filters({ publishedFrom: "2026-01-01" }), NOW)).toEqual([]);
    expect(filterWantedPosters([old], filters({ publishedTo: "2025-12-31" }), NOW).map((p) => p.id)).toEqual(["d"]);
  });

  it("computes age from the birth year", () => {
    expect(posterAge(poster({}), NOW)).toBe(36);
    expect(posterAge(poster({ birth_year: null }), NOW)).toBeNull();
  });
});
