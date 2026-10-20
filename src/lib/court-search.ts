type SearchCase = { id: string; person_name: string; case_number: string | null; offense: string };
type SearchCourt = { court: string; pending: SearchCase[]; open: SearchCase[]; closed: SearchCase[] };

export function searchCourtCases<T extends SearchCase>(courts: { court: string; pending: T[]; open: T[]; closed: T[] }[], court: string, query: string) {
  const term = query.trim().toLowerCase();
  if (!court && !term) return [];
  const selected = court ? courts.filter((group) => group.court === court) : courts;
  return selected.flatMap((group) =>
    (["pending", "open", "closed"] as const).flatMap((status) =>
      group[status]
        .filter((record) => !term || [record.person_name, record.case_number].some((value) => value?.toLowerCase().includes(term)))
        .map((record) => ({ ...record, status, court: group.court })),
    ),
  );
}