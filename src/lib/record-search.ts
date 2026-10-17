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

export type SearchableVehicle = {
  id: string;
  jurisdiction: string | null;
  case_number: string | null;
  plate_number: string | null;
  make: string | null;
  model: string | null;
};

/**
 * Filter a person's vehicles by court name and/or a free-text term
 * (case number, plate number, make or model — person pages list one
 * person's vehicles only, so names are never matched). Mirrors
 * searchCriminalRecords: an unknown court matches nothing, empty
 * inputs match everything.
 */
export function searchVehicles<T extends SearchableVehicle>(
  vehicles: T[],
  court: string,
  query: string,
): T[] {
  const term = query.trim().toLowerCase();
  const courtName = court.trim().toLowerCase();
  if (!courtName && !term) return vehicles;
  return vehicles.filter((vehicle) => {
    if (courtName && (vehicle.jurisdiction ?? "").trim().toLowerCase() !== courtName) return false;
    if (!term) return true;
    return [vehicle.case_number, vehicle.plate_number, vehicle.make, vehicle.model].some((value) =>
      value?.toLowerCase().includes(term),
    );
  });
}
