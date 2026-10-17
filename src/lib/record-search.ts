export type SearchableRecord = {
  id: string;
  offense: string;
  case_number: string | null;
  jurisdiction: string | null;
};

/**
 * Filter criminal records by court name and/or a free-text term
 * (case number or offense — person pages list one person's cases only,
 * so names are never matched). Mirrors searchCourtCases: an unknown
 * court matches nothing, empty inputs match everything.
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
    return [record.offense, record.case_number].some((value) =>
      value?.toLowerCase().includes(term),
    );
  });
}
