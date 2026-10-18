import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { approvalReasonSchema, reviewInputSchema } from "@/lib/approval-input";

export const listFileRemovalRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ personId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from("file_deletion_requests")
      .select("id,file_id,file_name,status,requested_at,requested_by,reviewed_at,reason")
      .eq("person_id", data.personId).order("requested_at", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const requestFileRemoval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ fileId: z.string().uuid(), reason: approvalReasonSchema }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("request_file_deletion", { _file_id: data.fileId, _reason: data.reason });
    if (error) throw new Error(error.message);
    return { id };
  });

export const reviewFileRemoval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => reviewInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: permitted, error: permissionError } = await context.supabase.rpc("can_delete_records", { _user_id: context.userId });
    if (permissionError || !permitted) throw new Error("Only admins or managers can approve removal");
    const { data: path, error } = await context.supabase.rpc("review_file_deletion", { _request_id: data.requestId, _approve: data.approve, _note: data.note });
    if (error) throw new Error(error.message);
    // The database atomically authorizes, removes the record and retains the decision.
    // Storage deletion runs as the authorized reviewer; restrictive storage RLS applies.
    if (path) {
      const { error: storageError } = await context.supabase.storage.from("person-files").remove([path]);
      return { storageRemoved: !storageError };
    }
    return { storageRemoved: true };
  });