import { describe, expect, it } from "vitest";
import { policeReportInputSchema, trafficTicketInputSchema } from "./incident-input";

const pid = "7552d402-96ef-4067-bb9c-070acb48c25a";

describe("traffic ticket input", () => {
  it("defaults a new ticket to unpaid", () => {
    expect(trafficTicketInputSchema.parse({ person_id: pid, violation: "Illegal parking", violation_date: "2026-10-20" }).status).toBe("unpaid");
  });
  it("rejects a negative fine", () => {
    expect(trafficTicketInputSchema.safeParse({ person_id: pid, violation: "Illegal parking", violation_date: "2026-10-20", fine_amount: "-5" }).success).toBe(false);
  });
  it("requires a violation", () => {
    expect(trafficTicketInputSchema.safeParse({ person_id: pid, violation: " ", violation_date: "2026-10-20" }).success).toBe(false);
  });
  it("requires both speeds on a speeding ticket", () => {
    expect(trafficTicketInputSchema.safeParse({ person_id: pid, violation: "Speeding", violation_date: "2026-10-20" }).success).toBe(false);
    expect(trafficTicketInputSchema.safeParse({ person_id: pid, violation: "Speeding", violation_date: "2026-10-20", speed_limit: "60" }).success).toBe(false);
    const r = trafficTicketInputSchema.parse({ person_id: pid, violation: "Speeding", violation_date: "2026-10-20", speed_limit: "60", recorded_speed: "95" });
    expect([r.speed_limit, r.recorded_speed]).toEqual([60, 95]);
  });
  it("rejects unrealistic speeds", () => {
    expect(trafficTicketInputSchema.safeParse({ person_id: pid, violation: "Speeding", violation_date: "2026-10-20", speed_limit: "60", recorded_speed: "900" }).success).toBe(false);
  });
  it("accepts a listed enhancement and drops empty ones", () => {
    const r = trafficTicketInputSchema.parse({ person_id: pid, violation: "Illegal parking", violation_date: "2026-10-20", enhancement: "Reckless driving" });
    expect(r.enhancement).toBe("Reckless driving");
    expect(trafficTicketInputSchema.parse({ person_id: pid, violation: "Illegal parking", violation_date: "2026-10-20", enhancement: "" }).enhancement).toBeNull();
    expect(trafficTicketInputSchema.safeParse({ person_id: pid, violation: "Illegal parking", violation_date: "2026-10-20", enhancement: "Made up offense" }).success).toBe(false);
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
