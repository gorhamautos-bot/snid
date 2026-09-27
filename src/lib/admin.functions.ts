import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const listAppUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Response("Forbidden", { status: 403 });

    const { data: users, error } = await context.supabase
      .from("profiles")
      .select("id, full_name, email, created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    const { data: roles, error: rolesError } = await context.supabase
      .from("user_roles")
      .select("user_id, role");
    if (rolesError) throw rolesError;
    return { users: users ?? [], roles: roles ?? [] };
  });

export const createAppUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        email: z.string().trim().email("Enter a valid email"),
        password: z.string().min(8, "Password must be at least 8 characters").max(72),
        full_name: z.string().trim().max(200).optional().transform((v) => (v ? v : null)),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Response("Forbidden", { status: 403 });

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
    });
    if (error) throw error;
    const userId = created.user?.id;
    if (!userId) throw new Error("Could not create the account");

    await supabaseAdmin.from("profiles").insert({
      id: userId,
      full_name: data.full_name,
      email: data.email,
    });
    await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: "user" });

    return { ok: true };
  });

export type AppUserRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  created_at: string;
};

export type UserRoleRow = {
  user_id: string;
  role: "admin" | "user";
};
