import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { getRequestHeader } from "@tanstack/react-start/server";

// Staff-only registry: every server function runs as the signed-in staff
// member (bearer token from the browser); database policies allow staff only.
export function getSupabase(): SupabaseClient<Database> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Missing Supabase environment variables");
  const header = getRequestHeader("authorization");
  const auth = header?.startsWith("Bearer ") && header !== `Bearer ${key}` ? header : null;
  return createClient<Database>(url, key, {
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) new Headers(init.headers).forEach((v, k) => headers.set(k, v));
        if (auth) headers.set("Authorization", auth);
        else headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function requireRecordDeletion(supabase: SupabaseClient<Database>) {
  const header = getRequestHeader("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : undefined;
  if (!token) throw new Error("Sign in to delete records");
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) throw new Error("Sign in to delete records");
  const { data, error } = await supabase.rpc("can_delete_records", { _user_id: user.id });
  if (error || !data) throw new Error("Only admins or managers can delete saved records");
}
