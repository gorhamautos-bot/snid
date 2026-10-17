export type TimelineVehicle = {
  id: string; person_id: string; make: string | null; model: string | null;
  plate_number: string | null; jurisdiction: string | null; case_number: string | null; created_at: string;
};
type VehicleCase = { id: string; case_number: string | null; jurisdiction: string | null; status: string | null };
type StatusEvent = { id: string; status: string | null; status_date: string | null; created_at: string; entry_type: string };

export function buildVehicleTimeline(personId: string, vehicles: readonly TimelineVehicle[], cases: readonly VehicleCase[], caseId: string, history: readonly StatusEvent[]) {
  return vehicles.filter((vehicle) => vehicle.person_id === personId).flatMap((vehicle) => {
    const linkedCase = vehicle.case_number?.trim()
      ? cases.find((record) => record.case_number === vehicle.case_number?.trim())
      : undefined;
    const base = {
      vehicle, court: vehicle.jurisdiction || linkedCase?.jurisdiction || null,
      caseNumber: vehicle.case_number, caseId: linkedCase?.id ?? null,
    };
    return [
      { ...base, key: `${vehicle.id}-recorded`, date: vehicle.created_at, kind: "Vehicle recorded", status: linkedCase?.status ?? null },
      ...(linkedCase?.id === caseId ? history.filter((event) => event.entry_type !== "note").map((event) => ({
        ...base, key: `${vehicle.id}-${event.id}`, date: event.status_date || event.created_at,
        kind: "Linked case status", status: event.status,
      })) : []),
    ];
  }).sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
}