type SearchCase = { id: string; person_name: string; case_number: string | null; offense: string; national_id?: string | null; driver_license_number?: string | null; plate_numbers?: (string | null)[] };
type CourtNumbers = { court_number?: string | null; court_id?: string | null };

export function searchCourtCases<T extends SearchCase>(courts: ({ court: string; pending: T[]; open: T[]; closed: T[] } & CourtNumbers)[], court: string, query: string) {
  const term = query.trim().toLowerCase();
  if (!court && !term) return [];
  const selected = court ? courts.filter((group) => group.court === court) : courts;
  return selected.flatMap((group) =>
    (["pending", "open", "closed"] as const).flatMap((status) =>
      group[status]
        .filter((record) => !term || [record.person_name, record.case_number, record.national_id, record.driver_license_number, ...(record.plate_numbers ?? []), group.court_number, group.court_id].some((value) => value?.toLowerCase().includes(term)))
        .map((record) => ({ ...record, status, court: group.court })),
    ),
  );
}

export function searchCourtPeople<T extends { national_id?: string | null; driver_license_number?: string | null; vehicles?: { plate_number: string | null }[] | null }>(people: T[], query: string) {
  const term = query.trim().toLowerCase();
  return term ? people.filter((person) => [person.national_id, person.driver_license_number, ...(person.vehicles ?? []).map((v) => v.plate_number)].some((value) => value?.toLowerCase().includes(term))) : [];
}