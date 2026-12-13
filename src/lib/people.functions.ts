import { createServerFn } from "@tanstack/react-start";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { wantedLevelSchema } from "@/lib/wanted";
import { personStatusSchema } from "@/lib/person-status";
import { relationshipInputSchema } from "@/lib/relationship-input";
import { omitUndefined, vehicleFieldsSchema } from "@/lib/vehicle-input";
import { identificationFieldsSchema } from "@/lib/identification";
import { isSingleIdentificationType, validateIdentificationUploads } from "@/lib/identification-upload";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export { vehicleFieldsSchema } from "@/lib/vehicle-input";

import { getSupabase, requireRecordDeletion } from "@/lib/supabase-user.server";

// Omitted (undefined) values must stay undefined so partial updates can drop
// them via omitUndefined; only present-but-empty values become null.
const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => (v === undefined ? undefined : v ? v : null));

export const personInputSchema = z.object({
  person_status: personStatusSchema.optional(),
  ...identificationFieldsSchema.shape,
  wanted_level: wantedLevelSchema,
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
  driver_license_number: optionalText(80),
  address: optionalText(500),
  notes: optionalText(2000),
  marital_status: optionalText(80),
  military_status: optionalText(120),
});

function withFullName(v: Omit<PersonInput, "marital_status" | "military_status"> & Partial<PersonInput>) {
  const { wanted_level, ...fields } = v;
  return {
    ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)),
    first_name: v.first_name,
    ...(wanted_level !== undefined ? { wanted_level } : {}),
    full_name: [v.first_name, v.middle_name, v.last_name].filter(Boolean).join(" "),
  };
}

export type PersonInput = z.infer<typeof personInputSchema>;

export const listPeople = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z
      .object({
        search: z.string().max(120).default(""),
        page: z.number().int().min(0).default(0),
        pageSize: z.number().int().min(1).max(100).default(25),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const PAGE_SIZE = data.pageSize;
    let query = supabase.from("people").select("*", { count: "exact" });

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
    z.object({ id: z.string().uuid(), photo_path: z.string().max(600).optional() }).extend(personInputSchema.omit({ marital_status: true, military_status: true }).shape).parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { id, photo_path, ...values } = data;
    const { error } = await supabase.from("people").update({ ...withFullName(values), ...(photo_path ? { photo_path } : {}) }).eq("id", id);
    if (error) throw error;
    return { ok: true };
  });

// Official status writes are separate from ordinary profile edits, staff-validated,
// and invoked only by the Courts Dashboard editor.
export const updateOfficialPerson = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid(), marital_status: optionalText(80), military_status: optionalText(120) }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: staff, error: roleError } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (roleError || staff !== true) throw new Error("Only approved staff can update official details");
    const { id, ...values } = data;
    const { error } = await context.supabase.from("people").update(omitUndefined(values)).eq("id", id).select("id").single();
    if (error) throw error;
    return { ok: true };
  });

export const deletePerson = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    await requireRecordDeletion(supabase);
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
        document_type: optionalText(120),
        document_date: optionalText(10),
        expiry_date: optionalText(10),
        case_status: optionalText(20),
        criminal_record_id: z.string().uuid().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    if (isSingleIdentificationType(data.document_type)) {
      const { data: existing, error: loadError } = await supabase.from("person_files")
        .select("document_type").eq("person_id", data.person_id).eq("document_type", data.document_type ?? "");
      if (loadError) throw loadError;
      validateIdentificationUploads(existing ?? [], [{ document_type: data.document_type ?? null, mime_type: data.mime_type ?? "" }]);
    }
    const { data: file, error } = await supabase
      .from("person_files")
      .insert(omitUndefined({
        person_id: data.person_id,
        file_name: data.file_name,
        file_path: data.file_path,
        mime_type: data.mime_type,
        file_size: data.file_size,
        document_type: data.document_type,
        document_date: data.document_date,
        expiry_date: data.expiry_date,
        case_status: data.case_status,
        criminal_record_id: data.criminal_record_id ?? null,
      }))
      .select("*")
      .single();
    if (error) throw error;
    return file;
  });

export const deletePersonFile = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    await requireRecordDeletion(supabase);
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
  person_status: string;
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
  national_id_issued_date: string | null;
  national_id_expiry_date: string | null;
  driver_license_number: string | null;
  driver_license_issued_date: string | null;
  driver_license_expiry_date: string | null;
  photo_path: string | null;
  wanted_level: number | null;
  marital_status: string | null;
  military_status: string | null;
  created_at: string;
};

export type PersonFileRow = {
  id: string;
  person_id: string;
  file_name: string;
  file_path: string;
  mime_type: string | null;
  file_size: number | null;
  document_type: string | null;
  document_date: string | null;
  expiry_date: string | null;
  replaced_at: string | null;
  case_status: string | null;
  created_by: string | null;
  created_at: string;
};

export const setPersonPhoto = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z.object({ id: z.string().uuid(), photo_path: z.string().min(1).max(600) }).parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { error } = await supabase.from("people").update({ photo_path: data.photo_path }).eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const criminalRecordFieldsSchema = z
  .object({
    offense: z.string().trim().min(1, "Offense is required").max(300),
    offense_date: optionalText(10),
    jurisdiction: optionalText(200),
    status: optionalText(80),
    sentence: optionalText(500),
    notes: optionalText(2000),
  });

export function checkCaseAgainstCourts(
  courts: { name: string; case_prefix: string }[],
  jurisdiction: string | null,
  caseNumber: string | null,
): string | null {
  if (!jurisdiction) return caseNumber ? "Choose the court for this case number" : null;
  const court = courts.find((c) => c.name === jurisdiction);
  if (!court) return `"${jurisdiction}" is not in the court list`;
  if (caseNumber && !caseNumber.toUpperCase().startsWith(court.case_prefix.toUpperCase()))
    return `Case numbers for ${court.name} must start with "${court.case_prefix}"`;
  return null;
}

export const addCriminalRecord = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({ person_id: z.string().uuid() })
      .extend(criminalRecordFieldsSchema.shape)
      .parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { data: rec, error } = await supabase.from("criminal_records").insert(omitUndefined(data)).select("id").single();
    if (error) throw error;
    await supabase.from("case_status_history").insert(omitUndefined({
      criminal_record_id: rec.id,
      status: data.status,
      status_date: data.offense_date,
      sentence: data.sentence,
      notes: "Record created",
    }));
    return { ok: true, id: rec.id };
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
    const { error } = await supabase.from("criminal_records").update(omitUndefined(values)).eq("id", id);
    if (error) throw error;
    return { ok: true };
  });

export const deleteCriminalRecord = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    await requireRecordDeletion(supabase);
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

export const addVehicle = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({ person_id: z.string().uuid() })
      .extend(vehicleFieldsSchema.shape)
      .parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { plate_renew_date, plate_expiry_date, ...fields } = data;
    const { error } = await supabase.from("vehicles").insert(omitUndefined({ ...fields, plate_renew_date: plate_renew_date ?? null, plate_expiry_date: plate_expiry_date ?? null }));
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
    const { error } = await supabase.from("vehicles").update(omitUndefined(values)).eq("id", id);
    if (error) throw error;
    return { ok: true };
  });

export const deleteVehicle = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    await requireRecordDeletion(supabase);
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
  registration_number: string | null;
  insurance: string | null;
  plate_renew_date: string | null;
  plate_expiry_date: string | null;
  jurisdiction: string | null;
  case_number: string | null;
  created_at: string;
};


// ---------- Family relationships ----------
// A row (person_id=A, related_person_id=B, relationship=R) means "B is A's R".
export type Relation =
  | "spouse"
  | "child"
  | "parent"
  | "father"
  | "mother"
  | "daughter"
  | "son"
  | "wife"
  | "husband";
// Selectable in the form. "spouse", "child" and "parent" remain only as
// display fallbacks for links saved before they were removed.
export const RELATION_VALUES: Relation[] = ["father", "mother", "daughter", "son", "wife", "husband"];
function inverseOf(rel: Relation, otherGender: string | null): Relation {
  if (rel === "wife") return "husband";
  if (rel === "husband") return "wife";
  const male = otherGender === "Male";
  const female = otherGender === "Female";
  if (rel === "father" || rel === "mother" || rel === "parent")
    return male ? "son" : female ? "daughter" : "child";
  if (rel === "son" || rel === "daughter" || rel === "child")
    return male ? "father" : female ? "mother" : "parent";
  return "spouse";
}
const parentLike: Relation[] = ["parent", "father", "mother"];
const childLike: Relation[] = ["child", "son", "daughter"];
const spouseLike: Relation[] = ["spouse", "wife", "husband"];

export type FamilyLink = {
  id: string;
  relationship: Relation;
  marriage_date: string | null;
  divorce_date: string | null;
  person: { id: string; full_name: string; photo_path: string | null; wanted_level: number | null; date_of_birth: string | null; gender: string | null };
};

async function loadFamily(supabase: SupabaseClient<Database>, personId: string): Promise<FamilyLink[]> {
  const { data, error } = await supabase
    .from("family_relationships")
    .select("id, person_id, related_person_id, relationship, marriage_date, divorce_date")
    .or(`person_id.eq.${personId},related_person_id.eq.${personId}`);
  if (error) throw error;
  const rows = data ?? [];
  const otherIds = rows.map((r) => (r.person_id === personId ? r.related_person_id : r.person_id));
  if (otherIds.length === 0) return [];
  const { data: people, error: pe } = await supabase
    .from("people")
    .select("id, full_name, photo_path, wanted_level, date_of_birth, gender")
    .in("id", otherIds);
  if (pe) throw pe;
  const byId = new Map((people ?? []).map((p) => [p.id, p]));
  const links: FamilyLink[] = [];
  for (const r of rows) {
    const mine = r.person_id === personId;
    const other = byId.get(mine ? r.related_person_id : r.person_id);
    if (!other) continue;
    const rel = r.relationship as Relation;
    links.push({ id: r.id, relationship: mine ? rel : inverseOf(rel, other.gender), marriage_date: r.marriage_date, divorce_date: r.divorce_date, person: other });
  }
  return links;
}

export const getFamily = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => loadFamily(getSupabase(), data.id));

export const getFamilyTree = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { data: person, error } = await supabase
      .from("people")
      .select("id, full_name, photo_path, wanted_level, date_of_birth")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    if (!person) throw new Response("Not found", { status: 404 });
    const family = await loadFamily(supabase, data.id);
    const parents = family.filter((f) => parentLike.includes(f.relationship));
    const children = family.filter((f) => childLike.includes(f.relationship));
    const grandparents = (
      await Promise.all(parents.map((p) => loadFamily(supabase, p.person.id)))
    )
      .flat()
      .filter((f) => parentLike.includes(f.relationship));
    const grandchildren = (
      await Promise.all(children.map((c) => loadFamily(supabase, c.person.id)))
    )
      .flat()
      .filter((f) => childLike.includes(f.relationship) && f.person.id !== data.id);
    const uniq = (l: FamilyLink[]) => [...new Map(l.map((x) => [x.person.id, x.person])).values()];
    return {
      person,
      grandparents: uniq(grandparents),
      parents: uniq(parents),
      spouses: uniq(family.filter((f) => spouseLike.includes(f.relationship))),
      children: uniq(children),
      grandchildren: uniq(grandchildren),
    };
  });

export const addRelationship = createServerFn({ method: "POST" })
  .inputValidator((data) =>
    z
      .object({
        person_id: z.string().uuid(),
        related_person_id: z.string().uuid(),
        relationship: z.enum(["father", "mother", "daughter", "son", "wife", "husband"]),
        marriage_date: optionalText(10),
        divorce_date: optionalText(10),
      })
      .refine((d) => d.person_id !== d.related_person_id, "A person cannot be related to themselves")
      .parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const { data: existing } = await supabase
      .from("family_relationships")
      .select("id")
      .or(
        `and(person_id.eq.${data.person_id},related_person_id.eq.${data.related_person_id}),and(person_id.eq.${data.related_person_id},related_person_id.eq.${data.person_id})`,
      );
    if (existing && existing.length > 0) throw new Error("These people are already linked");
    const { error } = await supabase.from("family_relationships").insert(omitUndefined(data));
    if (error) throw error;
    return { ok: true };
  });

export const deleteRelationship = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    await requireRecordDeletion(supabase);
    const { error } = await supabase.from("family_relationships").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true };
  });

export const updateRelationship = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: z.string().uuid(), values: relationshipInputSchema }).parse(input))
  .handler(async ({ data }) => {
    const sb = getSupabase();
    const { data: row, error } = await sb.from("family_relationships").select("person_id, related_person_id").eq("id", data.id).single();
    if (error) throw error;
    const v = data.values;
    if (row.person_id !== v.person_id && row.related_person_id !== v.person_id) throw new Error("Relationship not found for this person");
    const reversed = row.person_id !== v.person_id;
    const { data: duplicates, error: duplicateError } = await sb.from("family_relationships").select("id").neq("id", data.id)
      .or(`and(person_id.eq.${v.person_id},related_person_id.eq.${v.related_person_id}),and(person_id.eq.${v.related_person_id},related_person_id.eq.${v.person_id})`);
    if (duplicateError) throw duplicateError;
    if (duplicates?.length) throw new Error("These people are already linked");
    const { data: other, error: personError } = await sb.from("people").select("gender").eq("id", v.related_person_id).single();
    if (personError) throw personError;
    const { error: updateError } = await sb.from("family_relationships").update({
      person_id: reversed ? v.related_person_id : v.person_id,
      related_person_id: reversed ? v.person_id : v.related_person_id,
      relationship: reversed ? inverseOf(v.relationship, other.gender) : v.relationship,
      marriage_date: v.marriage_date, divorce_date: v.divorce_date,
    }).eq("id", data.id).select("id").single();
    if (updateError) throw updateError;
    return { ok: true };
  });

export const listPeopleOptions = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await getSupabase()
    .from("people")
    .select("id, full_name, first_name, middle_name, last_name, person_status, date_of_birth, national_id, driver_license_number, vehicles(plate_number), criminal_records(case_number)")
    .order("full_name")
    .limit(1000);
  if (error) throw error;
  return data ?? [];
});

// ---------- Case tracking ----------
export const listCases = createServerFn({ method: "GET" })
  .inputValidator((data) =>
    z
      .object({
        search: z.string().max(120).default(""),
        status: z.string().max(80).default(""),
        doc: z.string().max(120).default(""),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = getSupabase();
    const docTerm = data.doc.trim();
    let docIds: string[] | null = null;
    if (docTerm) {
      const like = `%${docTerm.replace(/[%_,()]/g, " ")}%`;
      const { data: files, error: fe } = await supabase
        .from("person_files")
        .select("criminal_record_id")
        .not("criminal_record_id", "is", null)
        .or(`file_name.ilike.${like},document_type.ilike.${like}`);
      if (fe) throw fe;
      const ids = [...new Set((files ?? []).map((f) => f.criminal_record_id).filter((x): x is string => !!x))];
      if (ids.length === 0) return { rows: [], statuses: [] };
      docIds = ids;
    }
    let q = supabase
      .from("criminal_records")
      .select("id, person_id, offense, offense_date, case_number, jurisdiction, status, sentence, created_at, people(full_name), person_files(document_type, expiry_date)")
      .order("offense_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(500);
    if (data.status) q = q.eq("status", data.status);
    if (docIds) q = q.in("id", docIds);
    const term = data.search.trim();
    if (term) {
      const like = `%${term.replace(/[%_,()]/g, " ")}%`;
      q = q.or(`offense.ilike.${like},case_number.ilike.${like},jurisdiction.ilike.${like}`);
    }
    const { data: rows, error } = await q;
    if (error) throw error;
    const { data: all } = await supabase.from("criminal_records").select("status");
    const statuses = [...new Set((all ?? []).map((r) => r.status).filter((s): s is string => !!s))].sort();
    return {
      rows: (rows ?? []).map((r) => ({
        ...r,
        person_name: (r.people as { full_name: string } | null)?.full_name ?? "Unknown",
        ...docValidity((r.person_files as { document_type: string | null; expiry_date: string | null }[] | null) ?? []),
      })),
      statuses,
    };
  });

export function docValidity(
  files: { document_type: string | null; expiry_date: string | null }[],
  today = new Date().toISOString().slice(0, 10),
) {
  const court = files.filter((f) => f.document_type === "Court document");
  return {
    document_count: files.length,
    court_valid: court.filter((f) => !f.expiry_date || f.expiry_date >= today).length,
    court_expired: court.filter((f) => f.expiry_date && f.expiry_date < today).length,
  };
}
