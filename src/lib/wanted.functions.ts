import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Staff management of wanted posters. Public reads go through the
// public_wanted_posters view directly from the browser (anon, read-only).

export const listWantedPosters = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("wanted_posters")
      .select("*, people(full_name, city, photo_path, wanted_level)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  });

type PosterInput = {
  id?: string;
  person_id: string;
  category: string;
  issuing_department: string;
  summary: string;
};

export const saveWantedPoster = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: PosterInput) => {
    if (!input.person_id) throw new Error("Select a person for the poster");
    if (!input.summary.trim()) throw new Error("Enter the public notice details");
    if (!input.category.trim()) throw new Error("Select a notice category");
    if (!input.issuing_department.trim()) throw new Error("Enter the issuing department");
    return input;
  })
  .handler(async ({ data, context }) => {
    const values = {
      person_id: data.person_id,
      category: data.category.trim(),
      issuing_department: data.issuing_department.trim(),
      summary: data.summary.trim(),
    };
    if (data.id) {
      const { error } = await context.supabase.from("wanted_posters").update(values).eq("id", data.id);
      if (error) throw error;
      return { id: data.id };
    }
    const { data: created, error } = await context.supabase
      .from("wanted_posters")
      // poster_number is assigned by the database trigger.
      .insert({ ...values, poster_number: "", created_by: context.userId })
      .select("id")
      .single();
    if (error) throw error;
    return { id: created.id };
  });

export const setWantedPosterStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; status: "draft" | "published" | "cancelled" }) => input)
  .handler(async ({ data, context }) => {
    const values =
      data.status === "published"
        ? { status: data.status, published_at: new Date().toISOString(), last_verified_at: new Date().toISOString() }
        : { status: data.status };
    const { error } = await context.supabase.from("wanted_posters").update(values).eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const setWantedPosterPublic = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; is_public: boolean }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("wanted_posters")
      .update({ is_public: data.is_public })
      .eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const markWantedPosterVerified = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("wanted_posters")
      .update({ last_verified_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const deleteWantedPoster = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    // RLS restricts deletion to admins/managers via can_delete_records.
    const { error } = await context.supabase.from("wanted_posters").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });
