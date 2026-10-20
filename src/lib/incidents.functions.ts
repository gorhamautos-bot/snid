import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { policeReportInputSchema, trafficTicketInputSchema } from "@/lib/incident-input";
import { matchesTicketFilters, ticketFiltersSchema, ticketRetentionCutoff, ticketUpdateSchema } from "@/lib/ticket-search";

export const createTrafficTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => trafficTicketInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("traffic_tickets").insert(data).select("id, ticket_number").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const createPoliceReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => policeReportInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("police_reports").insert(data).select("id, report_number").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const listPersonIncidents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ personId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const [tickets, reports] = await Promise.all([
      context.supabase.from("traffic_tickets").select("*").eq("person_id", data.personId).gte("created_at", ticketRetentionCutoff(new Date())).order("violation_date", { ascending: false }),
      context.supabase.from("police_reports").select("*").eq("person_id", data.personId).order("incident_date", { ascending: false }),
    ]);
    if (tickets.error) throw new Error(tickets.error.message);
    if (reports.error) throw new Error(reports.error.message);
    return { tickets: tickets.data ?? [], reports: reports.data ?? [] };
  });

export const listTrafficTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => ticketFiltersSchema.parse(data))
  .handler(async ({ data, context }) => {
    const tickets = [];
    const cutoff = ticketRetentionCutoff(new Date());
    for (let offset = 0; ; offset += 500) {
      const { data: rows, error } = await context.supabase.from("traffic_tickets")
        .select("*, people!inner(full_name)").gte("created_at", cutoff)
        .order("created_at", { ascending: false }).order("id").range(offset, offset + 499);
      if (error) throw new Error(error.message);
      tickets.push(...(rows ?? []));
      if (!rows || rows.length < 500) break;
    }
    const summary = { all: tickets.length, unpaid: tickets.filter((t) => t.status === "unpaid").length, paid: tickets.filter((t) => t.status === "paid").length };
    return { tickets: tickets.filter((ticket) => matchesTicketFilters(ticket, data)), summary };
  });

export const updateTrafficTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => ticketUpdateSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("traffic_tickets")
      .update({ status: data.status, officer_name: data.officer_name })
      .eq("id", data.id).eq("person_id", data.personId).gte("created_at", ticketRetentionCutoff(new Date()))
      .select("id").single();
    if (error) throw new Error(error.message);
    return row;
  });
