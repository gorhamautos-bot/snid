import { activeTicketFilter } from "@/lib/ticket-lifecycle";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { policeReportInputSchema, policeWarningInputSchema, trafficTicketInputSchema } from "@/lib/incident-input";
import { matchesTicketFilters, ticketFiltersSchema, ticketUpdateSchema } from "@/lib/ticket-search";
import { ticketPaymentSchema, ticketProcessingSchema } from "@/lib/ticket-processing";

export const createTrafficTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => trafficTicketInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    // ticket_number is assigned by the assign_ticket_number database trigger; the placeholder is always overwritten.
    const { data: row, error } = await context.supabase.from("traffic_tickets").insert({ ...data, ticket_number: "auto" }).select("id, ticket_number").single();
    if (error) throw new Error(error.message);
    if (data.officer_badge) {
      await context.supabase.from("profiles").update({ badge_number: data.officer_badge }).eq("id", context.userId);
    }
    return { ...row, violations: data.violations };
  });

/** Officer details for the signed-in user plus the person's saved vehicles, to prefill the ticket form. */
export const ticketFormDefaults = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ personId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const [profile, vehicles] = await Promise.all([
      context.supabase.from("profiles").select("full_name, email, badge_number").eq("id", context.userId).single(),
      context.supabase.from("vehicles").select("id, make, model, year, color, plate_number, registration_number").eq("person_id", data.personId).order("created_at", { ascending: false }),
    ]);
    const p = profile.data;
    return {
      officer_name: p?.full_name?.trim() || p?.email || "",
      officer_badge: p?.badge_number ?? "",
      vehicles: vehicles.data ?? [],
    };
  });

export const createPoliceReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => policeReportInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("police_reports").insert(data).select("id, report_number").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const createPoliceWarning = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => policeWarningInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase.from("police_warnings").insert(data).select("id, warning_number").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const listPersonIncidents = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ personId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const [tickets, reports, warnings] = await Promise.all([
      context.supabase.from("traffic_tickets").select("*").eq("person_id", data.personId).is("removed_at", null).or(activeTicketFilter(new Date())).order("violation_date", { ascending: false }),
      context.supabase.from("police_reports").select("*").eq("person_id", data.personId).order("incident_date", { ascending: false }),
      context.supabase.from("police_warnings").select("*").eq("person_id", data.personId).order("issued_date", { ascending: false }),
    ]);
    if (tickets.error) throw new Error(tickets.error.message);
    if (reports.error) throw new Error(reports.error.message);
    if (warnings.error) throw new Error(warnings.error.message);
    return { tickets: tickets.data ?? [], reports: reports.data ?? [], warnings: warnings.data ?? [] };
  });

export const listTrafficTickets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => ticketFiltersSchema.parse(data))
  .handler(async ({ data, context }) => {
    const tickets = [];
    const lifecycle = activeTicketFilter(new Date());
    for (let offset = 0; ; offset += 500) {
      const { data: rows, error } = await context.supabase.from("traffic_tickets")
        .select("*, people!inner(full_name), ticket_payments(id, amount, payment_date, reference, created_at)").is("removed_at", null).or(lifecycle)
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
    const { data: allowed, error: permissionError } = await context.supabase.rpc("can_process_tickets", { _user_id: context.userId });
    if (permissionError || !allowed) throw new Error("Only admins, managers and supervisors may process tickets");
    const { data: row, error } = await context.supabase.from("traffic_tickets")
      .update({ status: data.status, officer_name: data.officer_name })
      .eq("id", data.id).eq("person_id", data.personId).is("removed_at", null).or(activeTicketFilter(new Date()))
      .select("id").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const ticketProcessingAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: allowed, error } = await context.supabase.rpc("can_process_tickets", { _user_id: context.userId });
    if (error) throw new Error(error.message);
    if (!allowed) return { allowed: false, officers: [] };
    const { data: officers, error: officerError } = await context.supabase.rpc("ticket_officer_options");
    if (officerError) throw new Error(officerError.message);
    return { allowed: true, officers: officers ?? [] };
  });

export const processTrafficTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => ticketProcessingSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: permissionError } = await context.supabase.rpc("can_process_tickets", { _user_id: context.userId });
    if (permissionError || !allowed) throw new Error("Only admins, managers and supervisors may process tickets");
    const { data: officers, error: officerError } = await context.supabase.rpc("ticket_officer_options");
    if (officerError) throw new Error(officerError.message);
    const officer = officers?.find((o) => o.id === data.assigned_officer_id);
    if (data.assigned_officer_id && !officer) throw new Error("Choose an approved officer");
    const { data: row, error } = await context.supabase.from("traffic_tickets")
      .update({ status: data.status, due_date: data.due_date, assigned_officer_id: data.assigned_officer_id, officer_name: officer?.name ?? null })
      .eq("id", data.id).eq("person_id", data.personId).is("removed_at", null).or(activeTicketFilter(new Date())).select("id").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const assignTrafficTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => ticketProcessingSchema.omit({ status: true }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: permissionError } = await context.supabase.rpc("can_process_tickets", { _user_id: context.userId });
    if (permissionError || !allowed) throw new Error("Only admins, managers and supervisors may assign tickets");
    const { data: officers, error: officerError } = await context.supabase.rpc("ticket_officer_options");
    if (officerError) throw new Error(officerError.message);
    const officer = officers?.find((o) => o.id === data.assigned_officer_id);
    if (data.assigned_officer_id && !officer) throw new Error("Choose an approved officer");
    const { data: row, error } = await context.supabase.from("traffic_tickets")
      .update({ due_date: data.due_date, assigned_officer_id: data.assigned_officer_id, officer_name: officer?.name ?? null })
      .eq("id", data.id).eq("person_id", data.personId).is("removed_at", null).or(activeTicketFilter(new Date())).select("id").single();
    if (error) throw new Error(error.message);
    return row;
  });

export const recordTicketPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => ticketPaymentSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("record_ticket_payment", { _ticket_id: data.ticketId, _person_id: data.personId, _amount: data.amount, _payment_date: data.payment_date, _reference: data.reference });
    if (error) throw new Error(error.message);
    return { id };
  });
