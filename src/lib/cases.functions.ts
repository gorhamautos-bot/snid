import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSupabase } from "@/lib/supabase-user.server";
import { omitUndefined } from "@/lib/vehicle-input";

// Omitted (undefined) values must stay undefined so partial updates can drop
// them via omitUndefined; only present-but-empty values become null.
const opt = (max: number) =>
  z.string().trim().max(max).optional().transform((v) => (v === undefined ? undefined : v ? v : null));

export const getCase = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const sb = getSupabase();
    const { data: record, error } = await sb
      .from("criminal_records")
      .select("*, people(id, full_name)")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    if (!record) throw new Response("Not found", { status: 404 });
    const [{ data: history, error: he }, { data: docs, error: de }, { data: personDocs, error: pe }, { data: personRecords, error: pre }] =
      await Promise.all([
        sb
          .from("case_status_history")
          .select("*")
          .eq("criminal_record_id", data.id)
          .order("status_date", { ascending: true, nullsFirst: true })
          .order("created_at", { ascending: true }),
        sb.from("person_files").select("*").eq("criminal_record_id", data.id).order("document_date"),
        sb
          .from("person_files")
          .select("id, file_name, document_type")
          .eq("person_id", record.person_id)
          .is("criminal_record_id", null),
        sb
          .from("criminal_records")
          .select("id, person_id, offense, offense_date, case_number, jurisdiction, status, sentence")
          .eq("person_id", record.person_id)
          .order("offense_date", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false }),
      ]);
    if (he) throw he;
    if (de) throw de;
    if (pe) throw pe;
    if (pre) throw pre;
    const person = record.people as { id: string; full_name: string } | null;
    return { record, person, history: history ?? [], documents: docs ?? [], unlinkedDocuments: personDocs ?? [], personRecords: personRecords ?? [] };
  });

export const updateCaseStatus = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        status: z.string().trim().min(1, "Status is required").max(80),
        status_date: opt(10),
        sentence: opt(500),
        notes: opt(2000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const sb = getSupabase();
    const update: { status: string; sentence?: string } = { status: data.status };
    if (data.sentence) update.sentence = data.sentence;
    const { error } = await sb.from("criminal_records").update(update).eq("id", data.id);
    if (error) throw error;
    const { error: he } = await sb.from("case_status_history").insert(omitUndefined({
      criminal_record_id: data.id,
      status: data.status,
      status_date: data.status_date,
      sentence: data.sentence,
      notes: data.notes,
    }));
    if (he) throw he;
    return { ok: true };
  });

export const linkDocumentToCase = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ file_id: z.string().uuid(), criminal_record_id: z.string().uuid().nullable() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { error } = await getSupabase()
      .from("person_files")
      .update({ criminal_record_id: data.criminal_record_id })
      .eq("id", data.file_id);
    if (error) throw error;
    return { ok: true };
  });

export const getDocument = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const sb = getSupabase();
    const { data: file, error } = await sb
      .from("person_files")
      .select("*, people(id, full_name), criminal_records(id, offense, case_number)")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw error;
    if (!file) throw new Response("Not found", { status: 404 });
    const [{ data: people }, { data: cases }] = await Promise.all([
      sb.from("people").select("id, full_name").order("full_name").limit(1000),
      sb.from("criminal_records").select("id, offense, case_number").eq("person_id", file.person_id),
    ]);
    return {
      file,
      person: file.people as { id: string; full_name: string } | null,
      record: file.criminal_records as { id: string; offense: string; case_number: string | null } | null,
      people: people ?? [],
      cases: cases ?? [],
    };
  });

export const updateDocument = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        person_id: z.string().uuid(),
        document_type: opt(120),
        document_date: opt(10),
        expiry_date: opt(10),
        case_status: opt(20),
        criminal_record_id: z.string().uuid().nullable(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const sb = getSupabase();
    const { id, ...values } = data;
    // A case link must belong to the same person.
    if (values.criminal_record_id) {
      const { data: rec } = await sb
        .from("criminal_records")
        .select("person_id")
        .eq("id", values.criminal_record_id)
        .maybeSingle();
      if (rec?.person_id !== values.person_id) values.criminal_record_id = null;
    }
    const { error } = await sb.from("person_files").update(omitUndefined(values)).eq("id", id);
    if (error) throw error;
    return { ok: true };
  });

export type FamilyEvent = {
  key: string;
  type: "Birth" | "Marriage" | "Death";
  date: string | null;
  people: { id: string; full_name: string }[];
  relatives: { id: string; full_name: string; relationship: string }[];
};

export const listFamilyEvents = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ type: z.string().max(20).default("") }).parse(d))
  .handler(async ({ data }) => {
    const sb = getSupabase();
    const [{ data: people, error }, { data: rels, error: re }] = await Promise.all([
      sb.from("people").select("id, full_name, date_of_birth, date_of_death, gender").limit(2000),
      sb.from("family_relationships").select("person_id, related_person_id, relationship, marriage_date"),
    ]);
    if (error) throw error;
    if (re) throw re;
    const byId = new Map((people ?? []).map((p) => [p.id, p]));
    const inverseOf = (rel: string, otherGender: string | null | undefined): string => {
      if (rel === "wife") return "husband";
      if (rel === "husband") return "wife";
      const male = otherGender === "Male";
      const female = otherGender === "Female";
      if (rel === "father" || rel === "mother" || rel === "parent")
        return male ? "son" : female ? "daughter" : "child";
      if (rel === "son" || rel === "daughter" || rel === "child")
        return male ? "father" : female ? "mother" : "parent";
      return "spouse";
    };
    const parentLike = ["parent", "father", "mother"];
    const spouseLike = ["spouse", "wife", "husband"];
    const relativesOf = (id: string) =>
      (rels ?? []).flatMap((r) => {
        const mine = r.person_id === id;
        if (!mine && r.related_person_id !== id) return [];
        const other = byId.get(mine ? r.related_person_id : r.person_id);
        if (!other) return [];
        return [{ id: other.id, full_name: other.full_name, relationship: mine ? r.relationship : inverseOf(r.relationship, other.gender) }];
      });
    const events: FamilyEvent[] = [];
    for (const p of people ?? []) {
      const ref = { id: p.id, full_name: p.full_name };
      if (p.date_of_birth)
        events.push({
          key: `b-${p.id}`,
          type: "Birth",
          date: p.date_of_birth,
          people: [ref],
          relatives: relativesOf(p.id).filter((r) => parentLike.includes(r.relationship)),
        });
      if (p.date_of_death)
        events.push({
          key: `d-${p.id}`,
          type: "Death",
          date: p.date_of_death,
          people: [ref],
          relatives: relativesOf(p.id).filter((r) => !parentLike.includes(r.relationship)),
        });
    }
    for (const r of rels ?? []) {
      if (!spouseLike.includes(r.relationship)) continue;
      const a = byId.get(r.person_id);
      const b = byId.get(r.related_person_id);
      if (!a || !b) continue;
      events.push({
        key: `m-${r.person_id}-${r.related_person_id}`,
        type: "Marriage",
        date: r.marriage_date,
        people: [
          { id: a.id, full_name: a.full_name },
          { id: b.id, full_name: b.full_name },
        ],
        relatives: [],
      });
    }
    const filtered = data.type ? events.filter((e) => e.type === data.type) : events;
    filtered.sort((x, y) => (y.date ?? "").localeCompare(x.date ?? ""));
    return filtered;
  });

export const addCaseNote = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        note: z.string().trim().min(1, "Note cannot be empty").max(10000),
        note_date: opt(10),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { error } = await getSupabase().from("case_status_history").insert(omitUndefined({
      criminal_record_id: data.id,
      entry_type: "note",
      status_date: data.note_date,
      notes: data.note,
    }));
    if (error) throw error;
    return { ok: true };
  });

export const CLOSURE_REASONS = [
  "Convicted — sentence served",
  "Acquitted",
  "Charges dismissed",
  "Charges withdrawn",
  "Settled",
  "Insufficient evidence",
  "Other",
];

export const closeCase = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        reason: z.string().trim().min(1, "Reason is required").max(200),
        closed_at: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Closure date is required"),
        notes: opt(5000),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const sb = getSupabase();
    const { error } = await sb
      .from("criminal_records")
      .update({ status: "Closed", closed_at: data.closed_at, closure_reason: data.reason })
      .eq("id", data.id);
    if (error) throw error;
    const { error: he } = await sb.from("case_status_history").insert({
      criminal_record_id: data.id,
      entry_type: "closure",
      status: "Closed",
      status_date: data.closed_at,
      notes: [`Reason: ${data.reason}`, data.notes].filter(Boolean).join("\n"),
    });
    if (he) throw he;
    return { ok: true };
  });

export const reopenCase = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const sb = getSupabase();
    const { error } = await sb
      .from("criminal_records")
      .update({ status: "Reopened", closed_at: null, closure_reason: null })
      .eq("id", data.id);
    if (error) throw error;
    await sb.from("case_status_history").insert({
      criminal_record_id: data.id,
      status: "Reopened",
      status_date: new Date().toISOString().slice(0, 10),
      notes: "Case reopened",
    });
    return { ok: true };
  });

export const listExpiringCourtDocs = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ days: z.number().int().min(1).max(365).default(30) }).parse(d ?? {}))
  .handler(async ({ data }) => {
    const today = new Date();
    const limit = new Date(today.getTime() + data.days * 86400000).toISOString().slice(0, 10);
    const { data: rows, error } = await getSupabase()
      .from("person_files")
      .select("id, file_name, expiry_date, criminal_record_id, criminal_records(case_number, offense), people(full_name)")
      .eq("document_type", "Court document")
      .not("expiry_date", "is", null)
      .lte("expiry_date", limit)
      .order("expiry_date");
    if (error) throw error;
    const t = today.toISOString().slice(0, 10);
    return (rows ?? []).map((r) => ({
      id: r.id,
      file_name: r.file_name,
      expiry_date: r.expiry_date as string,
      expired: (r.expiry_date as string) < t,
      case_id: r.criminal_record_id,
      case_label:
        (r.criminal_records as { case_number: string | null; offense: string } | null)?.case_number ??
        (r.criminal_records as { offense: string } | null)?.offense ??
        null,
      person_name: r.people?.full_name ?? "Unknown",
      national_id: r.people?.national_id ?? null,
      driver_license_number: r.people?.driver_license_number ?? null,
      plate_numbers: (vehicles ?? []).filter((v) => v.person_id === r.person_id && Boolean(r.case_number) && v.case_number === r.case_number).map((v) => v.plate_number),
    }));
  });

export type CourtDashCase = { person_id: string; id: string; offense: string; case_number: string | null; offense_date: string | null; person_name: string; national_id: string | null; driver_license_number: string | null; plate_numbers: (string | null)[] };
export type CourtDashDoc = { id: string; file_name: string; document_type: string | null; expiry_date: string | null; expired: boolean; case_id: string };
export type CourtDash = { court: string; court_number: string | null; court_id?: string; pending: CourtDashCase[]; open: CourtDashCase[]; closed: CourtDashCase[]; docs: CourtDashDoc[] };

export const getCourtDashboard = createServerFn({ method: "GET" }).handler(async (): Promise<CourtDash[]> => {
  const sb = getSupabase();
  const { data: recs, error } = await sb
    .from("criminal_records")
    .select("id, person_id, offense, case_number, offense_date, status, jurisdiction, people(full_name, national_id, driver_license_number)")
    .order("offense_date", { ascending: false, nullsFirst: false });
  if (error) throw error;
  const [{ data: courts, error: ce }, { data: vehicles, error: ve }] = await Promise.all([
    sb.from("courts").select("id, name, case_prefix"),
    sb.from("vehicles").select("person_id, plate_number, case_number"),
  ]);
  if (ce) throw ce;
  if (ve) throw ve;
  const ids = (recs ?? []).map((r) => r.id);
  const { data: files, error: fe } = ids.length
    ? await sb.from("person_files").select("id, file_name, document_type, expiry_date, criminal_record_id").in("criminal_record_id", ids)
    : { data: [], error: null };
  if (fe) throw fe;
  const today = new Date().toISOString().slice(0, 10);
  const map = new Map<string, CourtDash>();
  const courtOf = new Map<string, string>();
  for (const r of recs ?? []) {
    const court = r.jurisdiction?.trim() || "No court entered";
    courtOf.set(r.id, court);
    const savedCourt = courts?.find((item) => item.name === court);
    if (!map.has(court)) map.set(court, { court, court_number: savedCourt?.case_prefix ?? null, court_id: savedCourt?.id, pending: [], open: [], closed: [], docs: [] });
    const g = map.get(court);
    if (!g) continue;
    const c: CourtDashCase = {
      person_id: r.person_id, id: r.id, offense: r.offense, case_number: r.case_number, offense_date: r.offense_date,
      person_name: r.people?.full_name ?? "Unknown",
      national_id: r.people?.national_id ?? null,
      driver_license_number: r.people?.driver_license_number ?? null,
      plate_numbers: (vehicles ?? []).filter((v) => v.person_id === r.person_id && Boolean(r.case_number) && v.case_number === r.case_number).map((v) => v.plate_number),
    };
    const s = (r.status ?? "").trim().toUpperCase();
    if (s === "OPEN") g.open.push(c);
    else if (s === "CLOSED") g.closed.push(c);
    else g.pending.push(c);
  }
  for (const f of files ?? []) {
    if (!f.criminal_record_id) continue;
    const g = map.get(courtOf.get(f.criminal_record_id) ?? "");
    if (!g) continue;
    g.docs.push({ id: f.id, file_name: f.file_name, document_type: f.document_type, expiry_date: f.expiry_date,
      expired: !!f.expiry_date && f.expiry_date < today, case_id: f.criminal_record_id });
  }
  const out = [...map.values()];
  for (const g of out) g.docs.sort((a, b) => (a.expiry_date ?? "9999").localeCompare(b.expiry_date ?? "9999"));
  return out.sort((a, b) => a.court.localeCompare(b.court));
});
