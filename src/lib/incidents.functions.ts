import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { policeReportInputSchema, trafficTicketInputSchema } from "@/lib/incident-input";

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
      context.supabase.from("traffic_tickets").select("*").eq("person_id", data.personId).order("violation_date", { ascending: false }),
      context.supabase.from("police_reports").select("*").eq("person_id", data.personId).order("incident_date", { ascending: false }),
    ]);
    if (tickets.error) throw new Error(tickets.error.message);
    if (reports.error) throw new Error(reports.error.message);
    return { tickets: tickets.data ?? [], reports: reports.data ?? [] };
  });
