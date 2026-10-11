import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

// Public registry: no sign-in required. Server functions use the publishable
// key; database policies grant anonymous access.
function getSupabase(): SupabaseClient<Database> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Missing Supabase environment variables");
  return createClient<Database>(url, key, {
    global: {
      fetch: (input, init) => {
        const headers = new Headers(
          typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
        );
        if (init?.headers) new Headers(init.headers).forEach((v, k) => headers.set(k, v));
        if (headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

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
  nationality: optionalText(120),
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
  .inputValidator((data) =>
    z
      .object({
        search: z.string().max(120).default(""),
        nationality: z.string().max(120).default(""),
        page: z.number().int().min(0).default(0),
        pageSize: z.number().int().min(1).max(100).default(25),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const PAGE_SIZE = data.pageSize;
    let query = supabase.from("people").select("*", { count: "exact" });

    const nationality = data.nationality.trim();
    if (nationality) query = query.eq("nationality", nationality);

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
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { data: person, error } = await supabase
      .from("people")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    if (!person) throw new Response("Not found", { status: 404 });

    const { data: files, error: filesError } = await supabase
      .from("person_files")
      .select("*")
      .eq("person_id", data.id)
      .order("created_at", { ascending: false });
    if (filesError) throw filesError;
    const { data: records, error: recError } = await supabase
      .from("criminal_records")
      .select("*")
      .eq("person_id", data.id)
      .order("offense_date", { ascending: false, nullsFirst: false });
    if (recError) throw recError;
    const { data: vehicles, error: vehError } = await supabase
      .from("vehicles")
      .select("*")
      .eq("person_id", data.id)
      .order("created_at", { ascending: true });
    if (vehError) throw vehError;
    return { person, files: files ?? [], records: records ?? [], vehicles: vehicles ?? [] };
  });

export const createPerson = createServerFn({ method: "POST" })
  .inputValidator((data) => personInputSchema.parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { data: person, error } = await supabase
      .from("people")
      .insert(withFullName(data))
      .select("id")
      .single();
    if (error) throw error;
    return { id: person.id };
  });

export const updatePerson = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({ id: z.string().uuid() }).extend(personInputSchema.shape).parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { id, ...values } = data;
    const { error } = await supabase.from("people").update(withFullName(values)).eq("id", id);
    if (error) throw error;
    return { ok: true };
  });

export const deletePerson = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { error } = await supabase.from("people").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const addPersonFile = createServerFn({ method: "POST" })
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
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { data: file, error } = await supabase
      .from("person_files")
      .insert({
        person_id: data.person_id,
        file_name: data.file_name,
        file_path: data.file_path,
        mime_type: data.mime_type,
        file_size: data.file_size,
      })
      .select("*")
      .single();
    if (error) throw error;
    return file;
  });

export const deletePersonFile = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { data: row, error } = await supabase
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
  nationality: string | null;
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
  .inputValidator((data) =>
    z.object({ id: z.string().uuid(), photo_path: z.string().min(1).max(600) }).parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { error } = await supabase
      .from("people")
      .update({ photo_path: data.photo_path })
      .eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const criminalRecordFieldsSchema = z
  .object({
    offense: z.string().trim().min(1, "Offense is required").max(300),
    offense_date: optionalText(10),
    case_number: optionalText(120),
    jurisdiction: optionalText(200),
    status: optionalText(80),
    sentence: optionalText(500),
    notes: optionalText(2000),
  });

export const addCriminalRecord = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({ person_id: z.string().uuid() })
      .extend(criminalRecordFieldsSchema.shape)
      .parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { error } = await supabase.from("criminal_records").insert(data);
    if (error) throw error;
    return { ok: true };
  });

export const updateCriminalRecord = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({ id: z.string().uuid() })
      .extend(criminalRecordFieldsSchema.shape)
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { id, ...values } = data;
    const supabase = getSupabase();
    const { error } = await supabase.from("criminal_records").update(values).eq("id", id);
    if (error) throw error;
    return { ok: true };
  });

export const deleteCriminalRecord = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { error } = await supabase.from("criminal_records").delete().eq("id", data.id);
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

export const vehicleFieldsSchema = z.object({
  make: optionalText(120),
  model: optionalText(120),
  year: optionalText(10),
  color: optionalText(60),
  plate_number: optionalText(40),
  insurance: optionalText(200),
});

export const addVehicle = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({ person_id: z.string().uuid() })
      .extend(vehicleFieldsSchema.shape)
      .parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { error } = await supabase.from("vehicles").insert(data);
    if (error) throw error;
    return { ok: true };
  });

export const updateVehicle = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({ id: z.string().uuid() })
      .extend(vehicleFieldsSchema.shape)
      .parse(data),
  )
  .handler(async ({ data }) => {
    const { id, ...values } = data;
    const supabase = getSupabase();
    const { error } = await supabase.from("vehicles").update(values).eq("id", id);
    if (error) throw error;
    return { ok: true };
  });

export const deleteVehicle = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { error } = await supabase.from("vehicles").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export type VehicleRow = {
  id: string;
  person_id: string;
  make: string | null;
  model: string | null;
  year: string | null;
  color: string | null;
  plate_number: string | null;
  insurance: string | null;
  created_at: string;
};
