import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getRecordPermissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("can_delete_records", { _user_id: context.userId });
    if (error) throw new Error(error.message);
    return { canDelete: data === true };
  });

export const listRecordChanges = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ personId: z.string().uuid().optional(), caseId: z.string().uuid().optional() })
    .refine((value) => Boolean(value.personId || value.caseId)).parse(data))
  .handler(async ({ data, context }) => {
    let query = context.supabase.from("record_change_history").select("*");
    if (data.personId) query = query.eq("person_id", data.personId);
    if (data.caseId) query = query.eq("criminal_record_id", data.caseId);
    const { data: rows, error } = await query.order("changed_at", { ascending: false }).limit(500);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });