export type SearchableRecord = {
  id: string;
  offense: string;
  case_number: string | null;
  jurisdiction: string | null;
  person_name?: string;
};

/**
 * Filter criminal records by court name and/or a free-text term
 * (person name, case number or offense). Mirrors searchCourtCases:
 * an unknown court matches nothing, empty inputs match everything.
 */
export function searchCriminalRecords<T extends SearchableRecord>(
  records: T[],
  court: string,
  query: string,
): T[] {
  const term = query.trim().toLowerCase();
  const courtName = court.trim().toLowerCase();
  if (!courtName && !term) return records;
  return records.filter((record) => {
    if (courtName && (record.jurisdiction ?? "").trim().toLowerCase() !== courtName) return false;
    if (!term) return true;
    return [record.offense, record.case_number, record.person_name].some((value) =>
      value?.toLowerCase().includes(term),
    );
  });
}
