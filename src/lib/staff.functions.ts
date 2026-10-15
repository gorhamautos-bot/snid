import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSupabase } from "@/lib/supabase-user.server";

export const listStaff = createServerFn({ method: "GET" }).handler(async () => {
  const sb = getSupabase();
  const [{ data: profiles, error }, { data: roles, error: re }] = await Promise.all([
    sb.from("profiles").select("id, email, created_at").order("created_at"),
    sb.from("user_roles").select("user_id, role"),
  ]);
  if (error) throw error;
  if (re) throw re;
  return (profiles ?? []).map((p) => ({
    id: p.id,
    email: p.email ?? "",
    role: (roles ?? []).find((r) => r.user_id === p.id && r.role === "admin")
      ? "admin"
      : (roles ?? []).some((r) => r.user_id === p.id) ? "staff" : "waiting",
  }));
});

export const setStaffAccess = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid(), grant: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const { error } = await getSupabase().rpc(data.grant ? "grant_staff_access" : "revoke_staff_access", { _target: data.id });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
