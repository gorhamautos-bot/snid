type SearchCase = { id: string; person_name: string; case_number: string | null; offense: string };
type SearchCourt = { court: string; pending: SearchCase[]; open: SearchCase[]; closed: SearchCase[] };

export function searchCourtCases(courts: SearchCourt[], court: string, query: string) {
  const term = query.trim().toLowerCase();
  const selected = courts.find((group) => group.court === court);
  if (!selected || !term) return [];
  return (["pending", "open", "closed"] as const).flatMap((status) =>
    selected[status]
      .filter((record) => [record.person_name, record.case_number].some((value) => value?.toLowerCase().includes(term)))
      .map((record) => ({ ...record, status })),
  );
}