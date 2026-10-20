import { describe, it, expect } from "vitest";
import { finesCollectionTotals } from "./fines-collection";
import { ticketTemplateDefaults, ticketTemplateSchema } from "./ticket-templates";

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