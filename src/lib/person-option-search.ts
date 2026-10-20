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
};

export function searchPersonOptions<T extends SearchPersonOption>(people: T[], query: string, field: PersonSearchField = "all") {
  const term = query.trim().toLowerCase();
  if (!term) return [];
  return people.filter((person) => {
    const plates = (person.vehicles ?? []).map((v) => v.plate_number);
    const birth = person.date_of_birth;
    const birthDisplay = birth ? `${birth.slice(5, 7)}/${birth.slice(8, 10)}/${birth.slice(0, 4)}` : null;
    const values = field === "all" ? [person.full_name, person.first_name, person.middle_name, person.last_name, birth, birthDisplay, person.national_id, person.driver_license_number, ...plates]
      : field === "plate_number" || field === "registration_number" ? plates
      : field === "date_of_birth" ? [birth, birthDisplay] : [person[field]];
    return values.some((value) => value?.toLowerCase().includes(term));
  });
}