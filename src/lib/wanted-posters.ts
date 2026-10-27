// Browser-safe helpers for the public Wanted Persons search and posters.

export const WANTED_CATEGORIES = [
  "Wanted person",
  "Missing person",
  "Person of interest",
  "Absconder",
] as const;

export const WANTED_POSTER_STATUSES = ["draft", "published", "cancelled"] as const;
export type WantedPosterStatus = (typeof WANTED_POSTER_STATUSES)[number];

export type PublicWantedPoster = {
  id: string;
  poster_number: string;
  category: string;
  issuing_department: string;
  summary: string;
  published_at: string | null;
  last_verified_at: string | null;
  person_id: string;
  full_name: string | null;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  photo_path: string | null;
  wanted_level: number | null;
  city: string | null;
  birth_year: number | null;
  case_numbers: string[] | null;
  offenses: string[] | null;
  case_statuses: string[] | null;
  plate_numbers: string[] | null;
};

export const emptyWantedFilters = {
  q: "",
  category: "",
  department: "",
  city: "",
  minAge: "",
  maxAge: "",
  publishedFrom: "",
  publishedTo: "",
  caseStatus: "",
  plate: "",
};
export type WantedFilters = typeof emptyWantedFilters;

export function posterAge(poster: Pick<PublicWantedPoster, "birth_year">, now: Date = new Date()): number | null {
  return poster.birth_year ? now.getFullYear() - poster.birth_year : null;
}

const includes = (value: string | null | undefined, term: string) =>
  (value ?? "").toLowerCase().includes(term);

/**
 * Filter published posters by the public search criteria. The main query
 * matches a full or partial name, a poster number or any linked case number.
 */
export function filterWantedPosters<T extends PublicWantedPoster>(
  posters: T[],
  filters: WantedFilters,
  now: Date = new Date(),
): T[] {
  const q = filters.q.trim().toLowerCase();
  const city = filters.city.trim().toLowerCase();
  const plate = filters.plate.trim().toLowerCase();
  const minAge = filters.minAge.trim() ? Number(filters.minAge) : null;
  const maxAge = filters.maxAge.trim() ? Number(filters.maxAge) : null;

  return posters.filter((poster) => {
    if (q) {
      const nameHit = includes(poster.full_name, q);
      const posterHit = includes(poster.poster_number, q);
      const caseHit = (poster.case_numbers ?? []).some((c) => includes(c, q));
      if (!nameHit && !posterHit && !caseHit) return false;
    }
    if (filters.category && poster.category !== filters.category) return false;
    if (filters.department && poster.issuing_department !== filters.department) return false;
    if (city && !includes(poster.city, city)) return false;
    if (filters.caseStatus && !(poster.case_statuses ?? []).includes(filters.caseStatus)) return false;
    if (plate && !(poster.plate_numbers ?? []).some((p) => includes(p, plate))) return false;
    if (minAge !== null || maxAge !== null) {
      const age = posterAge(poster, now);
      if (age === null) return false;
      if (minAge !== null && age < minAge) return false;
      if (maxAge !== null && age > maxAge) return false;
    }
    if (filters.publishedFrom) {
      if (!poster.published_at || poster.published_at.slice(0, 10) < filters.publishedFrom) return false;
    }
    if (filters.publishedTo) {
      if (!poster.published_at || poster.published_at.slice(0, 10) > filters.publishedTo) return false;
    }
    return true;
  });
}

export function formatVerifiedDate(value: string | null): string {
  if (!value) return "Not yet verified";
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
