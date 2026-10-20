import { describe, expect, it } from "vitest";
import { canProcessTicketRoles, ticketPaymentBalance, ticketPaymentSchema, ticketProcessingSchema } from "./ticket-processing";
const id = "7552d402-96ef-4067-bb9c-070acb48c25a";
describe("ticket processing", () => {
  for (const role of ["admin", "manager", "supervisor"]) it(`${role} may process tickets`, () => { expect(canProcessTicketRoles([role])).toBe(true); });
  it("ordinary officers and signed-out users cannot process", () => { expect(canProcessTicketRoles(["user"])).toBe(false); expect(canProcessTicketRoles([])).toBe(false); });
  it("links assignment to an officer UUID and stores nullable due dates", () => {
    expect(ticketProcessingSchema.parse({ id, personId: id, status: "unpaid", assigned_officer_id: id, due_date: "2026-11-20" })).toMatchObject({ assigned_officer_id: id, due_date: "2026-11-20" });
    expect(ticketProcessingSchema.parse({ id, personId: id, status: "unpaid", assigned_officer_id: "", due_date: "" })).toMatchObject({ assigned_officer_id: null, due_date: null });
    expect(ticketProcessingSchema.safeParse({ id, personId: id, status: "unpaid", assigned_officer_id: "not-an-officer", due_date: "" }).success).toBe(false);
  });
  it("tracks partial and completed payments", () => { expect(ticketPaymentBalance(30, [{ amount: 10 }])).toEqual({ paid: 10, balance: 20 }); expect(ticketPaymentBalance(30, [{ amount: 10 }, { amount: 20 }])).toEqual({ paid: 30, balance: 0 }); });
  it("requires positive payments with references and cent precision", () => {
    const payment = { ticketId: id, personId: id, amount: 10, payment_date: "2026-10-20", reference: "Receipt-101" };
    expect(ticketPaymentSchema.safeParse(payment).success).toBe(true);
    for (const amount of [0, -1, 1.001]) expect(ticketPaymentSchema.safeParse({ ...payment, amount }).success).toBe(false);
    expect(ticketPaymentSchema.safeParse({ ...payment, reference: " " }).success).toBe(false);
  });
});