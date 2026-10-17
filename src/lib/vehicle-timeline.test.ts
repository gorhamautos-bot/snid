import { describe, expect, it } from "vitest";
import { buildVehicleTimeline, collectDeletedVehicles } from "./vehicle-timeline";

const vehicle = { id: "v1", person_id: "p1", make: "Toyota", model: "Corolla", plate_number: "DEH231", jurisdiction: "Banadir", case_number: "2025-03-2213", created_at: "2025-03-01T10:00:00Z" };
const record = { id: "c1", case_number: "2025-03-2213", jurisdiction: "Banadir", status: "OPEN" };
const history = [
  { id: "h1", status: "PENDING", status_date: "2025-03-02", created_at: "2025-03-02T10:00:00Z", entry_type: "status" },
  { id: "h2", status: null, status_date: "2025-03-03", created_at: "2025-03-03T10:00:00Z", entry_type: "note" },
];

describe("vehicle timeline", () => {
  it("shows the saved vehicle court and case number without inventing its historical status", () => {
    const [entry] = buildVehicleTimeline("p1", [vehicle], [record], "c1", []);
    expect(entry).toMatchObject({ court: "Banadir", caseNumber: "2025-03-2213", status: null, caseId: "c1" });
  });
  it("never includes another person's vehicles", () => {
    expect(buildVehicleTimeline("p2", [vehicle], [record], "c1", history)).toEqual([]);
  });
  it("includes linked case status events in chronological order, not case notes", () => {
    expect(buildVehicleTimeline("p1", [vehicle], [record], "c1", history).map((entry) => entry.key)).toEqual(["v1-recorded", "v1-h1"]);
  });
  it("does not attach this case's history to vehicles linked to another case", () => {
    expect(buildVehicleTimeline("p1", [vehicle], [record], "other-case", history)).toHaveLength(1);
  });
  it("leaves unlinked vehicle status unset rather than borrowing the current case", () => {
    const [entry] = buildVehicleTimeline("p1", [{ ...vehicle, case_number: null }], [record], "c1", history);
    expect(entry).toMatchObject({ status: null, caseId: null, caseNumber: null });
  });
});

const audit = { id: "a1", table_name: "vehicles", record_id: "v1", person_id: "p1", criminal_record_id: null, action: "INSERT", changed_at: "2025-03-01T10:00:00Z", changed_by: null, changed_by_name: "Staff", before_values: null, after_values: vehicle };
describe("vehicle change history", () => {
  it("shows the actual addition date and actor without duplicating the addition", () => {
    const entries = buildVehicleTimeline("p1", [vehicle], [record], "c1", [], [audit]);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ date: audit.changed_at, actor: "Staff", kind: "Vehicle added" });
  });
  it("retains deleted vehicles with their deletion date and original information", () => {
    const deletion = { ...audit, id: "a2", action: "DELETE", changed_at: "2025-03-04T11:00:00Z", before_values: vehicle, after_values: null };
    const entries = buildVehicleTimeline("p1", [], [record], "c1", [], [audit, deletion]);
    expect(entries.at(-1)).toMatchObject({ kind: "Vehicle deleted", deleted: true, date: deletion.changed_at, vehicle: { plate_number: "DEH231" } });
  });
  it("shows before and after values for court, case number and vehicle information edits", () => {
    const update = { ...audit, id: "a2", action: "UPDATE", changed_at: "2025-03-04T11:00:00Z", before_values: vehicle, after_values: { ...vehicle, jurisdiction: "Karaan", case_number: "2025-04-2214", color: "Red" } };
    const entries = buildVehicleTimeline("p1", [vehicle], [record], "c1", [], [audit, update]);
    expect(entries.at(-1)?.fields).toEqual(expect.arrayContaining([{ field: "jurisdiction", before: "Banadir", after: "Karaan" }, { field: "case_number", before: "2025-03-2213", after: "2025-04-2214" }, { field: "color", before: null, after: "Red" }]));
    expect(entries[0]?.lastUpdated).toBe(update.changed_at);
  });
  it("never includes another person's audit events", () => {
    expect(buildVehicleTimeline("p2", [], [record], "c1", [], [audit])).toEqual([]);
  });
  it("retains status events from a previous case link after a vehicle is unlinked", () => {
    const unlinked = { ...vehicle, case_number: null };
    const update = { ...audit, id: "a2", action: "UPDATE", changed_at: "2025-03-04T11:00:00Z", before_values: vehicle, after_values: unlinked };
    const entries = buildVehicleTimeline("p1", [unlinked], [record], "c1", history, [audit, update]);
    expect(entries.find((entry) => entry.key === "v1-h1")).toMatchObject({ status: "PENDING", caseNumber: "2025-03-2213" });
  });
});

describe("collectDeletedVehicles (Previous Vehicle)", () => {
  const deletion = { ...audit, id: "a2", action: "DELETE", changed_at: "2025-03-04T11:00:00Z", before_values: vehicle, after_values: null };
  it("reconstructs deleted vehicles with their original information", () => {
    expect(collectDeletedVehicles("p1", [], [audit, deletion])).toMatchObject([{ ...vehicle, year: null, color: null, insurance: null }]);
  });
  it("excludes vehicles that are still saved", () => {
    expect(collectDeletedVehicles("p1", [vehicle], [audit, deletion])).toEqual([]);
  });
  it("ignores vehicles whose last event was an update, not a delete", () => {
    const update = { ...audit, id: "a2", action: "UPDATE", changed_at: "2025-03-04T11:00:00Z", before_values: vehicle, after_values: { ...vehicle, color: "Red" } };
    expect(collectDeletedVehicles("p1", [], [audit, update])).toEqual([]);
  });
  it("never includes another person's deleted vehicles", () => {
    expect(collectDeletedVehicles("p2", [], [audit, deletion])).toEqual([]);
  });
});