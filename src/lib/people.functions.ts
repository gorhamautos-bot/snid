import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => (v ? v : null));

export const personInputSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(100),
  middle_name: optionalText(100),
  last_name: optionalText(100),
  date_of_death: optionalText(10),
  house_number: optionalText(40),
  apartment_number: optionalText(40),
  city: optionalText(120),
  state: optionalText(120),
  zip_code: optionalText(20),
  country: optionalText(120),
  email: optionalText(320),
  phone: optionalText(40),
  gender: optionalText(40),
  date_of_birth: optionalText(10),
  national_id: optionalText(80),
  address: optionalText(500),
  notes: optionalText(2000),
});

function withFullName(v: PersonInput) {
  return {
    ...v,
    full_name: [v.first_name, v.middle_name, v.last_name].filter(Boolean).join(" "),
  };
}

export type PersonInput = z.infer<typeof personInputSchema>;

export const listPeople = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        search: z.string().max(120).default(""),
        page: z.number().int().min(0).default(0),
        pageSize: z.number().int().min(1).max(100).default(25),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const PAGE_SIZE = data.pageSize;
    let query = context.supabase
      .from("people")
      .select("*", { count: "exact" });

    const term = data.search.trim();
    if (term) {
      const like = `%${term.replace(/[%_]/g, (m) => `\\${m}`)}%`;
      query = query.or(
        `full_name.ilike.${like},city.ilike.${like},email.ilike.${like},phone.ilike.${like},national_id.ilike.${like}`,
      );
    }

    const from = data.page * PAGE_SIZE;
    const { data: rows, error, count } = await query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + PAGE_SIZE - 1);

    if (error) throw error;
    return {
      rows: rows ?? [],
      total: count ?? 0,
      page: data.page,
      pageSize: PAGE_SIZE,
    };
  });

export const getPerson = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: person, error } = await context.supabase
      .from("people")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    if (!person) throw new Response("Not found", { status: 404 });

    const { data: files, error: filesError } = await context.supabase
      .from("person_files")
      .select("*")
      .eq("person_id", data.id)
      .order("created_at", { ascending: false });
    if (filesError) throw filesError;
    const { data: records, error: recError } = await context.supabase
      .from("criminal_records")
      .select("*")
      .eq("person_id", data.id)
      .order("offense_date", { ascending: false, nullsFirst: false });
    if (recError) throw recError;
    return { person, files: files ?? [], records: records ?? [] };
  });

export const createPerson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => personInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: person, error } = await context.supabase
      .from("people")
      .insert({ ...withFullName(data), created_by: context.userId })
      .select("id")
      .single();
    if (error) throw error;
    return { id: person.id };
  });

export const updatePerson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ id: z.string().uuid() }).extend(personInputSchema.shape).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { id, ...values } = data;
    const { error } = await context.supabase.from("people").update(withFullName(values)).eq("id", id);
    if (error) throw error;
    return { ok: true };
  });

export const deletePerson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("people").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const addPersonFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        person_id: z.string().uuid(),
        file_name: z.string().trim().min(1).max(300),
        file_path: z.string().trim().min(1).max(600),
        mime_type: z.string().trim().max(120).optional().transform((v) => (v ? v : null)),
        file_size: z.number().int().min(0).optional().transform((v) => (typeof v === "number" ? v : null)),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { data: file, error } = await context.supabase
      .from("person_files")
      .insert({
        person_id: data.person_id,
        file_name: data.file_name,
        file_path: data.file_path,
        mime_type: data.mime_type,
        file_size: data.file_size,
        created_by: context.userId,
      })
      .select("*")
      .single();
    if (error) throw error;
    return file;
  });

export const deletePersonFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.supabase
      .from("person_files")
      .delete()
      .eq("id", data.id)
      .select("file_path")
      .maybeSingle();
    if (error) throw error;
    if (row?.file_path) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.storage.from("person-files").remove([row.file_path]);
    }
    return { ok: true };
  });

export type PersonRow = {
  id: string;
  full_name: string;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  date_of_death: string | null;
  house_number: string | null;
  apartment_number: string | null;
  city: string | null;
  state: string | null;
  zip_code: string | null;
  country: string | null;
  address: string | null;
  notes: string | null;
  email: string | null;
  phone: string | null;
  gender: string | null;
  date_of_birth: string | null;
  national_id: string | null;
  photo_path: string | null;
  created_at: string;
};

export type PersonFileRow = {
  id: string;
  person_id: string;
  file_name: string;
  file_path: string;
  mime_type: string | null;
  file_size: number | null;
  created_by: string | null;
  created_at: string;
};

export const setPersonPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ id: z.string().uuid(), photo_path: z.string().min(1).max(600) }).parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("people")
      .update({ photo_path: data.photo_path })
      .eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const addCriminalRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        person_id: z.string().uuid(),
        offense: z.string().trim().min(1, "Offense is required").max(300),
        offense_date: optionalText(10),
        case_number: optionalText(120),
        jurisdiction: optionalText(200),
        status: optionalText(80),
        sentence: optionalText(500),
        notes: optionalText(2000),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("criminal_records")
      .insert({ ...data, created_by: context.userId });
    if (error) throw error;
    return { ok: true };
  });

export const deleteCriminalRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("criminal_records").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export type CriminalRecordRow = {
  id: string;
  person_id: string;
  offense: string;
  offense_date: string | null;
  case_number: string | null;
  jurisdiction: string | null;
  status: string | null;
  sentence: string | null;
  notes: string | null;
  created_at: string;
};
