import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { reviewInputSchema } from "@/lib/approval-input";

export const listApprovalQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ tab: z.enum(["pending", "log"]), page: z.number().int().min(0).default(0) }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: allowed, error } = await context.supabase.rpc("can_delete_records", { _user_id: context.userId });
    if (error || !allowed) throw new Error("Only admins or managers can review requests");
    let profiles = context.supabase.from("profile_change_requests").select("*", { count: "exact" });
    let files = context.supabase.from("file_deletion_requests").select("*", { count: "exact" });
    if (data.tab === "pending") { profiles = profiles.eq("status", "pending"); files = files.eq("status", "pending"); }
    else { profiles = profiles.neq("status", "pending"); files = files.neq("status", "pending"); }
    const from = data.page * 25;
    const column = data.tab === "pending" ? "requested_at" : "reviewed_at";
    const [p, f] = await Promise.all([profiles.order(column, { ascending: false }).order("id").range(from, from + 24), files.order(column, { ascending: false }).order("id").range(from, from + 24)]);
    if (p.error || f.error) throw new Error("Could not load requests");
    const ids = [...new Set((f.data ?? []).map((r) => r.person_id))];
    const names = ids.length ? await context.supabase.from("people").select("id,full_name").in("id", ids) : { data: [] };
    return { profiles: p.data ?? [], files: (f.data ?? []).map((r) => ({ ...r, person_name: names.data?.find((p) => p.id === r.person_id)?.full_name ?? "Deleted profile" })), total: Math.max(p.count ?? 0, f.count ?? 0) };
  });

export const reviewProfileChange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => reviewInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("can_delete_records", { _user_id: context.userId });
    if (roleError || !allowed) throw new Error("Only admins or managers can review requests");
    const { error } = await context.supabase.rpc("review_profile_change", { _request_id: data.requestId, _approve: data.approve, _note: data.note });
    if (error) throw new Error(error.message);
    return { ok: true };
  });