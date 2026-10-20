export type SearchableRecord = {
  id: string;
  offense: string;
  case_number: string | null;
  jurisdiction: string | null;
  status?: string | null;
};

function normalizeStatus(value: string): string {
  return value.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

function searchedStatus(query: string): string | null {
  const value = normalizeStatus(query).replace(/ cases?$/, "");
  return ["open", "under investigation", "pending", "closed"].includes(value) ? value : null;
}

/**
 * Filter criminal records by court name and/or a free-text term
 * (case number, offense or status — person pages list one person's cases only,
 * so names are never matched). Mirrors searchCourtCases: an unknown
 * court matches nothing, empty inputs match everything.
 */
export function searchCriminalRecords<T extends SearchableRecord>(
  records: T[],
  court: string,
  query: string,
): T[] {
  const term = query.trim().toLowerCase();
  const status = searchedStatus(query);
  const courtName = court.trim().toLowerCase();
  if (!courtName && !term) return records;
  return records.filter((record) => {
    if (courtName && (record.jurisdiction ?? "").trim().toLowerCase() !== courtName) return false;
    if (!term) return true;
    if (status) return normalizeStatus(record.status ?? "") === status;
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
  color?: string | null;
  year?: string | null;
  /** true for a previous (deleted) vehicle reconstructed from audit history. */
  deleted?: boolean;
};

export type VehicleOwnership = "" | "current" | "previous";

/**
 * Filter a person's vehicles by court name, a free-text term
 * (case number, registration/plate number, color, make, model or year — person pages list one
 * person's vehicles only, so names are never matched) and/or an
 * ownership filter ("current" = still owned, "previous" = deleted).
 * Mirrors searchCriminalRecords: an unknown court matches nothing,
 * empty inputs match everything.
 */
export function searchVehicles<T extends SearchableVehicle>(
  vehicles: T[],
  court: string,
  query: string,
  ownership: VehicleOwnership = "",
): T[] {
  const term = query.trim().toLowerCase();
  const courtName = court.trim().toLowerCase();
  if (!courtName && !term && !ownership) return vehicles;
  return vehicles.filter((vehicle) => {
    if (ownership === "current" && vehicle.deleted) return false;
    if (ownership === "previous" && !vehicle.deleted) return false;
    if (courtName && (vehicle.jurisdiction ?? "").trim().toLowerCase() !== courtName) return false;
    if (!term) return true;
    return [vehicle.case_number, vehicle.plate_number, vehicle.color, vehicle.make, vehicle.model, vehicle.year].some((value) =>
      value?.toLowerCase().includes(term),
    );
  });
}
