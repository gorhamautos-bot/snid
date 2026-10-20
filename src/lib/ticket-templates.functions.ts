import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ticketTemplateSchema } from "./ticket-templates";

export const listTicketTemplates = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await context.supabase.from("ticket_templates").select("*").order("name").order("id").range(offset, offset + 499);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < 500) break;
  }
  return rows;
});
export const saveTicketTemplate = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input) => ticketTemplateSchema.extend({ id: z.string().uuid().optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { id, ...values } = data;
    const query = id ? context.supabase.from("ticket_templates").update(values).eq("id", id) : context.supabase.from("ticket_templates").insert({ ...values, created_by: context.userId });
    const { data: row, error } = await query.select("id").single();
    if (error) throw new Error(error.message);
    return row;
  });
export const setTicketTemplateActive = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), active: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("ticket_templates").update({ active: data.active }).eq("id", data.id).select("id").single();
    if (error) throw new Error(error.message);
    return { ok: true };
  });