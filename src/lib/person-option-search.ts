export const personSearchFields = [
  ["all", "All person details"], ["first_name", "First name"], ["middle_name", "Middle name"],
  ["last_name", "Last name"], ["date_of_birth", "Date of birth"], ["national_id", "ID Number (NIRA)"],
  ["driver_license_number", "Driver License Number"], ["plate_number", "Plate number"], ["registration_number", "Registration number"],
] as const;
export type PersonSearchField = typeof personSearchFields[number][0];
type SearchPersonOption = {
  id: string; full_name: string; first_name?: string | null; middle_name?: string | null; last_name?: string | null;
  date_of_birth: string | null; national_id?: string | null; driver_license_number?: string | null;
  vehicles?: { plate_number: string | null }[] | null;
  criminal_records?: { case_number: string | null }[] | null;
};

export function searchPersonOptions<T extends SearchPersonOption>(people: T[], query: string, field: PersonSearchField = "all") {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  return people.filter((person) => {
    const plates = (person.vehicles ?? []).map((v) => v.plate_number);
    const birth = person.date_of_birth;
    const birthDisplay = birth ? `${birth.slice(5, 7)}/${birth.slice(8, 10)}/${birth.slice(0, 4)}` : null;
    const values = field === "all" ? [person.full_name, person.first_name, person.middle_name, person.last_name, birth, birthDisplay, person.national_id, person.driver_license_number, ...plates, ...(person.criminal_records ?? []).map((r) => r.case_number)]
      : field === "plate_number" || field === "registration_number" ? plates
      : field === "date_of_birth" ? [birth, birthDisplay] : [person[field]];
    return values.some((value) => value?.toLowerCase().includes(term));
  });
}

export const emptyPersonLookup = { first_name: "", middle_name: "", last_name: "", date_of_birth: "", identifier_type: "national_id" as "national_id" | "driver_license_number" | "case_number" | "plate_number" | "registration_number", identifier: "" };
export type PersonLookup = typeof emptyPersonLookup;
export function isIdentityLookup(input: PersonLookup) {
  return ["national_id", "driver_license_number", "case_number", "plate_number", "registration_number"].includes(input.identifier_type);
}
export function findPersonByIdentityDetails<T extends SearchPersonOption>(people: T[], input: PersonLookup) {
  return isIdentityLookup(input) ? findPersonByFullDetails(people, input) : [];
}
export function completePersonLookup(input: PersonLookup) {
  return Boolean(input.first_name.trim() && input.last_name.trim() && /^\d{4}-\d{2}-\d{2}$/.test(input.date_of_birth) && input.identifier.trim());
}
export function findPersonByFullDetails<T extends SearchPersonOption>(people: T[], input: PersonLookup) {
  if (!completePersonLookup(input)) return [];
  const normalize = (value: string | null | undefined) => (value ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  return people.filter((p) => {
    if (normalize(p.first_name) !== normalize(input.first_name) || normalize(p.middle_name) !== normalize(input.middle_name) || normalize(p.last_name) !== normalize(input.last_name) || p.date_of_birth !== input.date_of_birth) return false;
    const identifiers = input.identifier_type === "plate_number" || input.identifier_type === "registration_number" ? (p.vehicles ?? []).map((v) => v.plate_number)
      : input.identifier_type === "case_number" ? (p.criminal_records ?? []).map((r) => r.case_number)
      : [p[input.identifier_type]];
    return identifiers.some((id) => normalize(id) === normalize(input.identifier));
  });
}