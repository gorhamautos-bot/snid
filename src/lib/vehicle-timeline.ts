import type { Database, Json } from "@/integrations/supabase/types";
import { changedFields } from "./record-history";

export type TimelineVehicle = {
  id: string; person_id: string; make: string | null; model: string | null;
  plate_number: string | null; registration_number?: string | null; jurisdiction: string | null; case_number: string | null; created_at: string;
  plate_renew_date?: string | null; plate_expiry_date?: string | null;
};
type VehicleCase = { id: string; case_number: string | null; jurisdiction: string | null; status: string | null };
type StatusEvent = { id: string; status: string | null; status_date: string | null; created_at: string; entry_type: string };
type VehicleChange = Database["public"]["Tables"]["record_change_history"]["Row"];

function vehicleSnapshot(value: Json | null, id: string, personId: string, date: string): TimelineVehicle | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const text = (key: string) => typeof value[key] === "string" ? value[key] : null;
  return { id, person_id: text("person_id") ?? personId, make: text("make"), model: text("model"), plate_number: text("plate_number"), registration_number: text("registration_number"), jurisdiction: text("jurisdiction"), case_number: text("case_number"), created_at: text("created_at") ?? date, plate_renew_date: text("plate_renew_date"), plate_expiry_date: text("plate_expiry_date") };
}

export type DeletedVehicle = TimelineVehicle & { year: string | null; color: string | null; insurance: string | null; registration_number: string | null; plate_renew_date: string | null; plate_expiry_date: string | null };

/**
 * Reconstruct previous (deleted) vehicles from audit history: the last
 * event per record is a DELETE and the vehicle is no longer saved.
 */
export function collectDeletedVehicles(personId: string, vehicles: readonly TimelineVehicle[], changes: readonly VehicleChange[] = []): DeletedVehicle[] {
  const saved = new Set(vehicles.filter((vehicle) => vehicle.person_id === personId).map((vehicle) => vehicle.id));
  const lastByRecord = new Map<string, VehicleChange>();
  for (const change of changes) {
    if (change.table_name !== "vehicles" || change.person_id !== personId) continue;
    const previous = lastByRecord.get(change.record_id);
    if (!previous || previous.changed_at.localeCompare(change.changed_at) <= 0) lastByRecord.set(change.record_id, change);
  }
  const deleted: DeletedVehicle[] = [];
  for (const [recordId, change] of lastByRecord) {
    if (saved.has(recordId) || change.action !== "DELETE") continue;
    const snapshot = vehicleSnapshot(change.before_values ?? change.after_values, recordId, personId, change.changed_at);
    if (!snapshot) continue;
    const value = change.before_values ?? change.after_values;
    const extra = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    const text = (key: string) => typeof extra[key] === "string" ? extra[key] as string : null;
    deleted.push({ ...snapshot, year: text("year"), color: text("color"), insurance: text("insurance"), registration_number: text("registration_number"), plate_renew_date: text("plate_renew_date"), plate_expiry_date: text("plate_expiry_date") });
  }
  return deleted.sort((a, b) => a.created_at.localeCompare(b.created_at));
}

export function buildVehicleTimeline(personId: string, vehicles: readonly TimelineVehicle[], cases: readonly VehicleCase[], caseId: string, history: readonly StatusEvent[], changes: readonly VehicleChange[] = []) {
  const audits = changes.filter((change) => change.table_name === "vehicles" && change.person_id === personId).sort((a, b) => a.changed_at.localeCompare(b.changed_at));
  const allVehicles = new Map(vehicles.filter((vehicle) => vehicle.person_id === personId).map((vehicle) => [vehicle.id, vehicle]));
  for (const change of audits) {
    if (allVehicles.has(change.record_id)) continue;
    const snapshot = vehicleSnapshot(change.after_values ?? change.before_values, change.record_id, personId, change.changed_at);
    if (snapshot) allVehicles.set(change.record_id, snapshot);
  }
  return [...allVehicles.values()].flatMap((vehicle) => {
    const vehicleAudits = audits.filter((change) => change.record_id === vehicle.id);
    const lastUpdated = vehicleAudits.at(-1)?.changed_at ?? vehicle.created_at;
    const deleted = vehicleAudits.at(-1)?.action === "DELETE";
    const linkedCase = vehicle.case_number?.trim()
      ? cases.find((record) => record.case_number === vehicle.case_number?.trim())
      : undefined;
    const base = {
      vehicle, court: vehicle.jurisdiction || linkedCase?.jurisdiction || null,
      caseNumber: vehicle.case_number, caseId: linkedCase?.id ?? null, lastUpdated, deleted,
    };
    return [
      ...(!vehicleAudits.some((change) => change.action === "INSERT") ? [{ ...base, key: `${vehicle.id}-recorded`, date: vehicle.created_at, kind: "Vehicle added", status: null as string | null, actor: null as string | null, fields: [] as ReturnType<typeof changedFields> }] : []),
      ...vehicleAudits.map((change) => {
        const snapshot = vehicleSnapshot(change.after_values ?? change.before_values, vehicle.id, personId, change.changed_at) ?? vehicle;
        const snapshotCase = cases.find((record) => Boolean(snapshot.case_number?.trim()) && record.case_number === snapshot.case_number?.trim());
        return { ...base, vehicle: snapshot, court: snapshot.jurisdiction, caseNumber: snapshot.case_number, caseId: snapshotCase?.id ?? null,
          key: change.id, date: change.changed_at, kind: change.action === "INSERT" ? "Vehicle added" : change.action === "DELETE" ? "Vehicle deleted" : "Vehicle updated",
          status: null as string | null, actor: change.changed_by_name,
          fields: change.action === "UPDATE" ? changedFields(change.before_values, change.after_values) : [],
        };
      }),
      ...history.filter((event) => event.entry_type !== "note").flatMap((event) => {
        const date = event.status_date || event.created_at;
        const cutoff = date.length === 10 ? `${date}T23:59:59.999Z` : date;
        if (vehicle.created_at > cutoff) return [];
        const lastChange = vehicleAudits.filter((change) => change.changed_at <= cutoff).at(-1);
        if (lastChange?.action === "DELETE") return [];
        const snapshot = lastChange
          ? vehicleSnapshot(lastChange.after_values, vehicle.id, personId, date)
          : vehicleSnapshot(vehicleAudits[0]?.before_values ?? null, vehicle.id, personId, date) ?? vehicle;
        const eventCase = cases.find((record) => Boolean(snapshot?.case_number?.trim()) && record.case_number === snapshot?.case_number?.trim());
        if (!snapshot || eventCase?.id !== caseId) return [];
        return [{ ...base, vehicle: snapshot, court: snapshot.jurisdiction || eventCase.jurisdiction, caseNumber: snapshot.case_number, caseId,
          key: `${vehicle.id}-${event.id}`, date, kind: "Linked case status", status: event.status,
          actor: null as string | null, fields: [] as ReturnType<typeof changedFields> }];
      }),
    ];
  }).sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
}