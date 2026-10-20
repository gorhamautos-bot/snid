import { z } from "zod";
import { TICKET_STATUSES } from "@/lib/incident-input";

export const ticketFiltersSchema = z.object({
  person: z.string().trim().max(200).default(""),
  officer: z.string().trim().max(120).default(""),
  status: z.enum(["all", ...TICKET_STATUSES]).default("all"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).default(""),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal("")).default(""),
}).refine((v) => !v.from || !v.to || v.from <= v.to, { message: "End date must be on or after start date", path: ["to"] });
export type TicketFilters = z.infer<typeof ticketFiltersSchema>;
export const emptyTicketFilters: TicketFilters = { person: "", officer: "", status: "all", from: "", to: "" };

export function ticketRetentionCutoff(now: Date): string {
  const year = now.getUTCFullYear() - 3;
  const month = now.getUTCMonth();
  const day = Math.min(now.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return new Date(Date.UTC(year, month, day, now.getUTCHours(), now.getUTCMinutes(), now.getUTCSeconds(), now.getUTCMilliseconds())).toISOString();
}

type SearchableTicket = { status: string; violation_date: string; officer_name: string | null; people: { full_name: string } | null };
export function matchesTicketFilters(ticket: SearchableTicket, filters: TicketFilters): boolean {
  return (filters.status === "all" || ticket.status === filters.status)
    && (!filters.from || ticket.violation_date >= filters.from)
    && (!filters.to || ticket.violation_date <= filters.to)
    && (ticket.people?.full_name ?? "").toLowerCase().includes(filters.person.toLowerCase())
    && (ticket.officer_name ?? "").toLowerCase().includes(filters.officer.toLowerCase());
}

export const ticketUpdateSchema = z.object({
  id: z.string().uuid(), personId: z.string().uuid(),
  status: z.enum(TICKET_STATUSES), officer_name: z.string().trim().max(120).transform((v) => v || null),
});