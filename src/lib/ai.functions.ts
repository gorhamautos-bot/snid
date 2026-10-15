import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

import { getRequestHeader } from "@tanstack/react-start/server";

// Staff-only registry: every server function runs as the signed-in staff
// member (bearer token from the browser); database policies allow staff only.
function getSupabase(): SupabaseClient<Database> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Missing Supabase environment variables");
  const auth = getRequestHeader("authorization");
  if (!auth?.startsWith("Bearer ") || auth === `Bearer ${key}`) throw new Error("Please sign in");
  return createClient<Database>(url, key, {
    global: {
      headers: { Authorization: auth },
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) new Headers(init.headers).forEach((v, k) => headers.set(k, v));
        headers.set("Authorization", auth);
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const inputSchema = z.object({
  person_id: z.string().uuid(),
  record_ids: z.array(z.string().uuid()).max(50).default([]),
  vehicle_ids: z.array(z.string().uuid()).max(50).default([]),
});

export const generateProfileSummary = createServerFn({ method: "POST" })
  .inputValidator((data) => inputSchema.parse(data))
  .handler(async ({ data }) => {
    // Re-read the selected records from the database so the summary is always
    // grounded in what the registry actually stores, not client-provided text.
    const supabase = getSupabase();
    const { data: person, error: personError } = await supabase
      .from("people")
      .select("*")
      .eq("id", data.person_id)
      .maybeSingle();
    if (personError) throw personError;
    if (!person) throw new Response("Not found", { status: 404 });

    const { data: records, error: recError } = await supabase
      .from("criminal_records")
      .select("*")
      .eq("person_id", data.person_id)
      .in("id", data.record_ids.length > 0 ? data.record_ids : ["00000000-0000-0000-0000-000000000000"]);
    if (recError) throw recError;

    const { data: vehicles, error: vehError } = await supabase
      .from("vehicles")
      .select("*")
      .eq("person_id", data.person_id)
      .in("id", data.vehicle_ids.length > 0 ? data.vehicle_ids : ["00000000-0000-0000-0000-000000000000"]);
    if (vehError) throw vehError;

    const { generateProfileSummaryText } = await import("@/lib/ai/profile-summary.server");
    const summary = await generateProfileSummaryText({
      person,
      records: records ?? [],
      vehicles: vehicles ?? [],
    });
    return { summary };
  });
