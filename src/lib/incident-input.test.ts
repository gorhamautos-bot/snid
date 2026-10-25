import { describe, expect, it } from "vitest";
import { combineAmPm, policeReportInputSchema, policeWarningInputSchema, toTimeAmPm, trafficTicketInputSchema } from "./incident-input";

const pid = "7552d402-96ef-4067-bb9c-070acb48c25a";

describe("traffic ticket input", () => {
  it("accepts up to 20 violations under one person and rejects 21", () => {
    const violations = Array.from({ length: 20 }, (_, i) => ({ violation: `Offense ${i + 1}` }));
    const base = { person_id: pid, violation_date: "2026-10-21", violations };
    const ticket = trafficTicketInputSchema.parse(base);
    expect(ticket.violations).toHaveLength(20);
    expect(ticket.person_id).toBe(pid);
    expect(ticket.violation).toContain("Offense 20");
    expect(trafficTicketInputSchema.safeParse({ ...base, violations: [...violations, { violation: "Offense 21" }] }).success).toBe(false);
  });
  it("requires at least one violation", () => {
    expect(trafficTicketInputSchema.safeParse({ person_id: pid, violation_date: "2026-10-21", violations: [] }).success).toBe(false);
    expect(trafficTicketInputSchema.safeParse({ person_id: pid, violation_date: "2026-10-21" }).success).toBe(false);
  });
  it("validates speeds independently for every violation", () => {
    const base = { person_id: pid, violation_date: "2026-10-21", violations: [{ violation: "Illegal parking" }, { violation: "Speeding", speed_limit: "60", recorded_speed: "95", enhancement: "Careless driving" }] };
    expect(trafficTicketInputSchema.parse(base).violations[1]).toEqual({ violation: "Speeding", speed_limit: 60, recorded_speed: 95, enhancement: "Careless driving" });
    expect(trafficTicketInputSchema.safeParse({ ...base, violations: [{ violation: "Illegal parking" }, { violation: "Speeding" }] }).success).toBe(false);
  });
  it("allows repeated ticket input for the same person", () => {
    const input = { person_id: pid, violation: "Illegal parking", violation_date: "2026-10-21" };
    expect([trafficTicketInputSchema.parse(input), trafficTicketInputSchema.parse(input)].map(t => t.person_id)).toEqual([pid, pid]);
  });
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

describe("police warning input", () => {
  it("requires a warning type, date and details", () => {
    expect(policeWarningInputSchema.safeParse({ person_id: pid, warning_type: "", issued_date: "2026-10-25", summary: "Warned about noise" }).success).toBe(false);
    expect(policeWarningInputSchema.safeParse({ person_id: pid, warning_type: "Traffic warning", issued_date: "2026-10-25", summary: " " }).success).toBe(false);
    expect(policeWarningInputSchema.safeParse({ person_id: pid, warning_type: "Traffic warning", issued_date: "25/10/2026", summary: "Warned about noise" }).success).toBe(false);
  });
  it("accepts a complete warning and keeps optional fields nullable", () => {
    const r = policeWarningInputSchema.parse({ person_id: pid, warning_type: "Verbal caution", issued_date: "2026-10-25", summary: "Cautioned about disturbance", location: "Hodan, Banadir", officer_name: "Officer Ali" });
    expect([r.warning_type, r.location, r.officer_name]).toEqual(["Verbal caution", "Hodan, Banadir", "Officer Ali"]);
    expect(policeWarningInputSchema.parse({ person_id: pid, warning_type: "Other", issued_date: "2026-10-25", summary: "General warning" }).location).toBeNull();
  });
});

describe("violation time", () => {
  it("saves an AM/PM selection as 24-hour time", () => {
    expect(combineAmPm("3", "45", "PM")).toBe("15:45");
    expect(combineAmPm("12", "05", "AM")).toBe("00:05");
    expect(combineAmPm("12", "00", "PM")).toBe("12:00");
  });
  it("rejects an incomplete or out-of-range selection", () => {
    expect(combineAmPm("", "45", "PM")).toBeNull();
    expect(combineAmPm("13", "45", "PM")).toBeNull();
    expect(combineAmPm("3", "5", "PM")).toBeNull();
  });
  it("displays a saved time as AM/PM", () => {
    expect(toTimeAmPm("15:45")).toBe("3:45 PM");
    expect(toTimeAmPm("00:05")).toBe("12:05 AM");
    expect(toTimeAmPm("09:07")).toBe("9:07 AM");
    expect(toTimeAmPm(null)).toBeNull();
  });
  it("stores the violation time on a ticket and rejects invalid times", () => {
    const r = trafficTicketInputSchema.parse({ person_id: pid, violation: "Speeding", violation_date: "2026-10-20", speed_limit: "60", recorded_speed: "95", violation_time: "15:45" });
    expect(r.violation_time).toBe("15:45");
    expect(trafficTicketInputSchema.parse({ person_id: pid, violation: "Illegal parking", violation_date: "2026-10-20" }).violation_time).toBeNull();
    expect(trafficTicketInputSchema.safeParse({ person_id: pid, violation: "Illegal parking", violation_date: "2026-10-20", violation_time: "25:99" }).success).toBe(false);
    expect(trafficTicketInputSchema.safeParse({ person_id: pid, violation: "Illegal parking", violation_date: "2026-10-20", violation_time: "3:45 PM" }).success).toBe(false);
  });
});
