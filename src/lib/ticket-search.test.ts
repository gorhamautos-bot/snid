import { describe, expect, it } from "vitest";
import { emptyTicketFilters, matchesTicketFilters, ticketFiltersSchema, ticketRetentionCutoff, ticketUpdateSchema } from "./ticket-search";

const ticket = { status: "unpaid", violation_date: "2026-10-20", officer_name: "Amina Hassan", people: { full_name: "Nuur Adan" } };
describe("ticket register", () => {
  it("matches the linked person only", () => {
    expect(matchesTicketFilters(ticket, { ...emptyTicketFilters, person: "NUUR" })).toBe(true);
    expect(matchesTicketFilters(ticket, { ...emptyTicketFilters, person: "Ahmed" })).toBe(false);
  });
  it("filters unpaid and paid exactly", () => {
    expect(matchesTicketFilters(ticket, { ...emptyTicketFilters, status: "unpaid" })).toBe(true);
    expect(matchesTicketFilters(ticket, { ...emptyTicketFilters, status: "paid" })).toBe(false);
    expect(matchesTicketFilters({ ...ticket, status: "paid" }, { ...emptyTicketFilters, status: "paid" })).toBe(true);
  });
  it("filters handling officer case insensitively", () => {
    expect(matchesTicketFilters(ticket, { ...emptyTicketFilters, officer: "hASSan" })).toBe(true);
    expect(matchesTicketFilters(ticket, { ...emptyTicketFilters, officer: "Ali" })).toBe(false);
  });
  it("uses inclusive violation date bounds", () => {
    expect(matchesTicketFilters(ticket, { ...emptyTicketFilters, from: "2026-10-20", to: "2026-10-20" })).toBe(true);
    expect(matchesTicketFilters(ticket, { ...emptyTicketFilters, from: "2026-10-21" })).toBe(false);
    expect(matchesTicketFilters(ticket, { ...emptyTicketFilters, to: "2026-10-19" })).toBe(false);
  });
  it("combines every filter", () => {
    expect(matchesTicketFilters(ticket, { person: "Nuur", officer: "Amina", from: "2026-10-01", to: "2026-10-31", status: "unpaid" })).toBe(true);
    expect(matchesTicketFilters(ticket, { person: "Nuur", officer: "Ali", from: "2026-10-01", to: "2026-10-31", status: "unpaid" })).toBe(false);
  });
  it("retains the exact 36-month issuance boundary", () => {
    const cutoff = ticketRetentionCutoff(new Date("2026-10-20T08:18:00Z"));
    expect(cutoff).toBe("2023-10-20T08:18:00.000Z");
    expect(new Date("2023-10-20T08:18:00Z").toISOString() >= cutoff).toBe(true);
    expect(new Date("2023-10-20T08:17:59Z").toISOString() >= cutoff).toBe(false);
  });
  it("clamps leap-day retention to calendar months", () => {
    expect(ticketRetentionCutoff(new Date("2028-02-29T00:00:00Z"))).toBe("2025-02-28T00:00:00.000Z");
  });
  it("rejects inverted dates and unsupported payment states", () => {
    expect(ticketFiltersSchema.safeParse({ from: "2026-10-21", to: "2026-10-20" }).success).toBe(false);
    expect(ticketUpdateSchema.safeParse({ id: "7552d402-96ef-4067-bb9c-070acb48c25a", personId: "7552d402-96ef-4067-bb9c-070acb48c25a", status: "pending", officer_name: "Ali" }).success).toBe(false);
  });
});