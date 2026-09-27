import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Creates the signed-in user's profile card on first visit and grants the
 * very first account the admin role.
 */
export const ensureProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    let { data: profile } = await context.supabase
      .from("profiles")
      .select("id, full_name, email")
      .eq("id", context.userId)
      .maybeSingle();

    if (!profile) {
      const { data: userData } = await context.supabase.auth.getUser();
      const meta = (userData.user?.user_metadata ?? {}) as Record<string, unknown>;
      const values = {
        id: context.userId,
        full_name:
          typeof meta["full_name"] === "string" ? (meta["full_name"] as string) : null,
        email: userData.user?.email ?? null,
      };
      const { data: created } = await context.supabase
        .from("profiles")
        .insert(values)
        .select("id, full_name, email")
        .single();
      profile = created ?? values;
      // The very first account becomes the admin.
      await context.supabase.rpc("claim_first_admin");
    }

    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });

    return { profile, isAdmin: isAdmin === true };
  });

export type SessionProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
};
