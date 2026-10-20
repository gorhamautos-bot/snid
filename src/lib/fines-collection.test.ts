import { describe, it, expect } from "vitest";
import { finesCollectionTotals } from "./fines-collection";
import { ticketTemplateDefaults, ticketTemplateSchema } from "./ticket-templates";
import { isTicketCourtPage } from "./ticket-location";
import { ticketProcessingSchema } from "./ticket-processing";

it("allows payments and disposition only on court pages", () => {
  expect(isTicketCourtPage("/search")).toBe(false);
  expect(isTicketCourtPage("/court-dashboard")).toBe(true);
  expect(isTicketCourtPage("/fines-collection")).toBe(true);
});
it("assignment input cannot change ticket status", () => {
  const data = ticketProcessingSchema.omit({ status: true }).parse({ id: "11111111-1111-4111-8111-111111111111", personId: "22222222-2222-4222-8222-222222222222", status: "paid", assigned_officer_id: "", due_date: "" });
  expect(data).not.toHaveProperty("status");
});

describe("fines collection", () => {
  it("deducts partial payments from outstanding unpaid fines", () => {
    expect(finesCollectionTotals([{ status: "unpaid", fine_amount: 30, ticket_payments: [{ amount: 10 }] }])).toEqual({ collected: 10, outstanding: 20, missing: 0 });
  });
  it("does not collect dismissed or contested balances", () => {
    expect(finesCollectionTotals(["dismissed", "contested", "paid"].map(status => ({ status, fine_amount: 30, ticket_payments: [] }))).outstanding).toBe(0);
  });
  it("flags missing fines rather than treating them as payable", () => {
    expect(finesCollectionTotals([{ status: "unpaid", fine_amount: null, ticket_payments: [] }]).missing).toBe(1);
  });
});
describe("ticket templates", () => {
  it("prefills only reusable ticket details", () => {
    expect(ticketTemplateDefaults({ name: "Parking", violation: "Illegal parking", fine_amount: 15, location: "Wadajir", notes: "Parking zone" })).toEqual({ violation: "Illegal parking", fine_amount: "15", location: "Wadajir", notes: "Parking zone" });
  });
  it("rejects negative template fines", () => {
    expect(ticketTemplateSchema.safeParse({ name: "Parking", violation: "Illegal parking", fine_amount: -1 }).success).toBe(false);
  });
});