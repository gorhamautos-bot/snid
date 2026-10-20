import { z } from "zod";
import { TICKET_STATUSES } from "./incident-input";

const validDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(new Date(v + "T00:00:00Z").getTime()) && new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v;
const optionalDate = z.string().refine((v) => !v || validDate(v), "Enter a valid date").transform((v) => v || null);
export const ticketProcessingSchema = z.object({
  id: z.string().uuid(), personId: z.string().uuid(),
  status: z.enum(TICKET_STATUSES), assigned_officer_id: z.string().uuid().or(z.literal("")).transform((v) => v || null),
  due_date: optionalDate,
});
export const ticketPaymentSchema = z.object({
  ticketId: z.string().uuid(), personId: z.string().uuid(),
  amount: z.coerce.number().finite().positive().max(99999999.99).refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 0.000001, "Use at most two decimal places"),
  payment_date: z.string().refine(validDate, "Enter a valid payment date"), reference: z.string().trim().min(1, "Payment reference is required").max(120),
});
export function canProcessTicketRoles(roles: readonly string[]) { return roles.some((role) => ["admin", "manager", "supervisor"].includes(role)); }
export function ticketPaymentBalance(fine: number | null, payments: readonly { amount: number }[]) {
  const paid = Math.round(payments.reduce((sum, p) => sum + Number(p.amount), 0) * 100) / 100;
  return { paid, balance: fine === null ? null : Math.max(0, Math.round((fine - paid) * 100) / 100) };
}