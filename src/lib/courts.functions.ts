import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSupabase, requireRecordDeletion } from "@/lib/supabase-user.server";

export type Court = { id: string; name: string; jurisdiction: string; case_prefix: string };

export const listCourts = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await getSupabase()
    .from("courts")
    .select("id, name, jurisdiction, case_prefix")
    .order("name");
  if (error) throw error;
  return (data ?? []) as Court[];
});

export const addCourt = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        name: z.string().trim().min(1, "Court name is required").max(200),
        jurisdiction: z.string().trim().min(1, "Jurisdiction is required").max(200),
        case_prefix: z.string().trim().min(1, "Case number prefix is required").max(40),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { error } = await getSupabase().from("courts").insert(data);
    if (error) throw new Error(error.code === "23505" ? "A court with that name already exists" : error.message);
    return { ok: true };
  });

export const deleteCourt = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    await requireRecordDeletion(supabase);
    const { error } = await supabase.from("courts").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const updateCourt = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(200), jurisdiction: z.string().trim().min(1).max(200), case_prefix: z.string().trim().min(1).max(40) }).parse(input))
  .handler(async ({ data }) => {
    const { id, ...values } = data;
    const { error } = await getSupabase().from("courts").update(values).eq("id", id).select("id").single();
    if (error) throw error;
    return { ok: true };
  });
