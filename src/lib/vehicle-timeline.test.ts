import { describe, expect, it } from "vitest";
import { buildVehicleTimeline } from "./vehicle-timeline";

const vehicle = { id: "v1", person_id: "p1", make: "Toyota", model: "Corolla", plate_number: "DEH231", jurisdiction: "Banadir", case_number: "2025-03-2213", created_at: "2025-03-01T10:00:00Z" };
const record = { id: "c1", case_number: "2025-03-2213", jurisdiction: "Banadir", status: "OPEN" };
const history = [
  { id: "h1", status: "PENDING", status_date: "2025-03-02", created_at: "2025-03-02T10:00:00Z", entry_type: "status" },
  { id: "h2", status: null, status_date: "2025-03-03", created_at: "2025-03-03T10:00:00Z", entry_type: "note" },
];

describe("vehicle timeline", () => {
  it("shows the saved vehicle court and case number with its linked case status", () => {
    const [entry] = buildVehicleTimeline("p1", [vehicle], [record], "c1", []);
    expect(entry).toMatchObject({ court: "Banadir", caseNumber: "2025-03-2213", status: "OPEN", caseId: "c1" });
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