import { describe, expect, it } from "vitest";
import { policeReportInputSchema, trafficTicketInputSchema } from "./incident-input";

const pid = "7552d402-96ef-4067-bb9c-070acb48c25a";

describe("traffic ticket input", () => {
  it("defaults a new ticket to unpaid", () => {
    expect(trafficTicketInputSchema.parse({ person_id: pid, violation: "Speeding", violation_date: "2026-10-20" }).status).toBe("unpaid");
  });
  it("rejects a negative fine", () => {
    expect(trafficTicketInputSchema.safeParse({ person_id: pid, violation: "Speeding", violation_date: "2026-10-20", fine_amount: "-5" }).success).toBe(false);
  });
  it("requires a violation", () => {
    expect(trafficTicketInputSchema.safeParse({ person_id: pid, violation: " ", violation_date: "2026-10-20" }).success).toBe(false);
  });
});

describe("police report input", () => {
  it("requires a summary", () => {
    expect(policeReportInputSchema.safeParse({ person_id: pid, report_type: "Theft", incident_date: "2026-10-20", summary: "" }).success).toBe(false);
  });
  it("defaults to open with the person as subject", () => {
    const r = policeReportInputSchema.parse({ person_id: pid, report_type: "Theft", incident_date: "2026-10-20", summary: "Stolen phone" });
    expect([r.status, r.person_role]).toEqual(["open", "subject"]);
  });
});
