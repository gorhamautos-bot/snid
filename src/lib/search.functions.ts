import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { getSupabase } from "@/lib/supabase-user.server";
import { searchIdentificationDocuments } from "@/lib/identification-search";
import { mergeVehicleOwners, searchScopeSchema, scopeSearchResults } from "@/lib/search-scope";
import { activeTicketFilter, isActiveTicket } from "@/lib/ticket-lifecycle";

export type SearchPerson = {
  id: string;
  full_name: string;
  city: string | null;
  national_id: string | null;
  wanted_level: number | null;
  photo_path: string | null;
  date_of_birth?: string | null;
  address?: string | null;
  driver_license_number?: string | null;
  national_id_expiry_date?: string | null;
  driver_license_expiry_date?: string | null;
  criminal_records?: { id: string; case_number: string | null; offense: string; status: string | null }[];
  traffic_tickets?: { id: string; ticket_number: string; violation: string; status: string | null; violation_date: string | null }[];
  police_warnings?: { id: string; warning_number: string; warning_type: string; issued_date: string | null; location: string | null; officer_name: string | null }[];
};

export type SearchCase = {
  id: string;
  case_number: string | null;
  offense: string;
  status: string | null;
  person_id: string;
  person_name: string;
};

export type SearchDocument = {
  id: string;
  file_name: string | null;
  document_type: string | null;
  person_id: string;
  person_name: string;
};

export type SearchVehicle = {
  id: string;
  person_id: string;
  plate_number: string | null;
  plate_expiry_date: string | null;
  make: string | null;
  model: string | null;
  year: string | null;
  color: string | null;
  person_name: string;
  photo_path: string | null;
  wanted_level: number | null;
  national_id_expiry_date: string | null;
  driver_license_expiry_date: string | null;
};

export type SearchReport = {
  id: string;
  report_number: string;
  report_type: string;
  incident_date: string | null;
  location: string | null;
  officer_name: string | null;
  status: string | null;
  person_id: string;
  person_name: string;
};

export type SearchTicket = {
  id: string;
  ticket_number: string;
  violation: string;
  violation_date: string | null;
  location: string | null;
  plate_number: string | null;
  officer_name: string | null;
  status: string | null;
  person_id: string;
  person_name: string;
};

export type SearchWarning = {
  id: string;
  warning_number: string;
  warning_type: string;
  issued_date: string | null;
  location: string | null;
  officer_name: string | null;
  person_id: string;
  person_name: string;
};

export type GlobalSearchResults = {
  people: SearchPerson[];
  cases: SearchCase[];
  vehicles: SearchVehicle[];
  documents: SearchDocument[];
  reports: SearchReport[];
  tickets: SearchTicket[];
  warnings: SearchWarning[];
};

const escapeLike = (term: string) => term.replace(/[%_,()]/g, " ");

const vehicleLikeFilter = (like: string) =>
  `plate_number.ilike.${like},registration_number.ilike.${like},make.ilike.${like},model.ilike.${like},year.ilike.${like},color.ilike.${like}`;

const loadOwners = async (supabase: ReturnType<typeof getSupabase>, personIds: string[]): Promise<SearchPerson[]> => {
  if (!personIds.length) return [];
  const { data, error } = await supabase
    .from("people")
    .select("id, full_name, city, national_id, wanted_level, photo_path, date_of_birth, address, driver_license_number, national_id_expiry_date, driver_license_expiry_date, criminal_records(id, case_number, offense, status), traffic_tickets(id, ticket_number, violation, status, violation_date, created_at, removed_at, restored_at), police_warnings(id, warning_number, warning_type, issued_date, location, officer_name)")
    .in("id", personIds)
    .order("full_name");
  if (error) throw error;
  // Search cards show only current tickets, matching the person profile:
  // removed and aged-out tickets stay in the record but are not listed.
  const now = new Date();
  return (data ?? []).map((person) => ({
    ...person,
    traffic_tickets: ((person.traffic_tickets ?? []) as { id: string; ticket_number: string; violation: string; status: string | null; violation_date: string | null; created_at: string; removed_at: string | null; restored_at: string | null }[])
      .filter((t) => isActiveTicket(t, now))
      .map(({ created_at: _c, removed_at: _r, restored_at: _s, ...ticket }) => ticket),
  })) as SearchPerson[];
};

export const globalSearch = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ q: z.string().trim().max(120).default(""), scope: searchScopeSchema.default("all") }).parse(data))
  .handler(async ({ data }): Promise<GlobalSearchResults> => {
    const term = data.q.trim();
    if (!term) return { people: [], cases: [], vehicles: [], documents: [], reports: [], tickets: [], warnings: [] };

    const supabase = getSupabase();
    const like = `%${escapeLike(term)}%`;

    if (data.scope === "vehicles") {
      const { data: rows, error } = await supabase.from("vehicles")
        .select("id, person_id, plate_number, plate_expiry_date, make, model, year, color, people(full_name, photo_path, wanted_level, national_id_expiry_date, driver_license_expiry_date)")
        .or(vehicleLikeFilter(like))
        .order("created_at", { ascending: false }).limit(25);
      if (error) throw error;
      const vehicles = (rows ?? []).map(({ people: owner, ...vehicle }) => ({
        ...vehicle, person_name: owner?.full_name ?? "Unknown", photo_path: owner?.photo_path ?? null,
        wanted_level: owner?.wanted_level ?? null, national_id_expiry_date: owner?.national_id_expiry_date ?? null,
        driver_license_expiry_date: owner?.driver_license_expiry_date ?? null,
      }));
      // A plate or vehicle match also finds the owner as a person result.
      const owners = await loadOwners(supabase, [...new Set(vehicles.map((v) => v.person_id))]);
      return { people: mergeVehicleOwners([], vehicles, owners), cases: [], documents: [], reports: [], tickets: [], warnings: [], vehicles };
    }

    const typeTerm = term.toLowerCase().replace(/['’()]/g, "").replace(/\s+/g, " ").trim();
    const documentTerm = ["nira", "id number", "id number nira", "id card", "national id card"].includes(typeTerm)
      ? "National ID card"
      : ["driver license", "drivers license", "driver license number", "drivers license number", "driving license"].includes(typeTerm) ? "Driver's license" : term;
    const documentLike = `%${escapeLike(documentTerm)}%`;
    const documentSelect = "id, person_id, file_name, document_type, replaced_at, people(full_name, national_id, driver_license_number)" as const;
    const [peopleRes, casesRes, vehiclesRes, docsRes, numberOwnersRes, reportsRes, ticketsRes, warningsRes] = await Promise.all([
      supabase
        .from("people")
        .select("id, full_name, city, national_id, wanted_level, photo_path")
        .or(
          `full_name.ilike.${like},city.ilike.${like},email.ilike.${like},phone.ilike.${like},national_id.ilike.${like},address.ilike.${like}`,
        )
        .order("full_name")
        .limit(25),
      supabase
        .from("criminal_records")
        .select("id, person_id, offense, case_number, jurisdiction, status, people(full_name)")
        .or(`offense.ilike.${like},case_number.ilike.${like},jurisdiction.ilike.${like}`)
        .order("offense_date", { ascending: false, nullsFirst: false })
        .limit(25),
      supabase
        .from("vehicles")
        .select("id, person_id, plate_number, plate_expiry_date, make, model, year, color, people(full_name, photo_path, wanted_level, national_id_expiry_date, driver_license_expiry_date)")
        .or(vehicleLikeFilter(like))
        .order("created_at", { ascending: false })
        .limit(25),
      supabase
        .from("person_files")
        .select(documentSelect)
        .or(`file_name.ilike.${like},document_type.ilike.${documentLike}`)
        .order("created_at", { ascending: false })
        .limit(25),
      supabase.from("people").select("id").or(`national_id.ilike.${like},driver_license_number.ilike.${like}`).limit(25),
      supabase
        .from("police_reports")
        .select("id, person_id, report_number, report_type, incident_date, location, officer_name, status, people(full_name)")
        .or(`report_number.ilike.${like},report_type.ilike.${like},location.ilike.${like},officer_name.ilike.${like},summary.ilike.${like}`)
        .order("incident_date", { ascending: false, nullsFirst: false })
        .limit(25),
      supabase
        .from("traffic_tickets")
        .select("id, person_id, ticket_number, violation, violation_date, location, plate_number, officer_name, status, people(full_name)")
        .or(`ticket_number.ilike.${like},violation.ilike.${like},plate_number.ilike.${like},officer_name.ilike.${like}`)
        .is("removed_at", null)
        .or(activeTicketFilter(new Date()))
        .order("violation_date", { ascending: false, nullsFirst: false })
        .limit(25),
      supabase
        .from("police_warnings")
        .select("id, person_id, warning_number, warning_type, issued_date, location, officer_name, people(full_name)")
        .or(`warning_number.ilike.${like},warning_type.ilike.${like},location.ilike.${like},officer_name.ilike.${like},summary.ilike.${like}`)
        .order("issued_date", { ascending: false, nullsFirst: false })
        .limit(25),
    ]);

    if (peopleRes.error) throw peopleRes.error;
    if (casesRes.error) throw casesRes.error;
    if (vehiclesRes.error) throw vehiclesRes.error;
    if (docsRes.error) throw docsRes.error;
    if (numberOwnersRes.error) throw numberOwnersRes.error;
    if (reportsRes.error) throw reportsRes.error;
    if (ticketsRes.error) throw ticketsRes.error;
    if (warningsRes.error) throw warningsRes.error;
    const ownerIds = (numberOwnersRes.data ?? []).map((owner) => owner.id);
    const numberDocsRes = ownerIds.length
      ? await supabase.from("person_files").select(documentSelect).in("person_id", ownerIds)
        .in("document_type", ["National ID card", "Driver's license"]).order("created_at", { ascending: false }).limit(25)
      : { data: [], error: null };
    if (numberDocsRes.error) throw numberDocsRes.error;

    const cases: SearchCase[] = (casesRes.data ?? []).map((r) => ({
      id: r.id,
      case_number: r.case_number,
      offense: r.offense,
      status: r.status,
      person_id: r.person_id,
      person_name: (r.people as { full_name: string } | null)?.full_name ?? "Unknown",
    }));

    const vehicles: SearchVehicle[] = (vehiclesRes.data ?? []).map((v) => {
      const owner = v.people;
      return {
        id: v.id,
        person_id: v.person_id,
        plate_number: v.plate_number,
        plate_expiry_date: v.plate_expiry_date,
        make: v.make,
        model: v.model,
        year: v.year,
        color: v.color,
        person_name: owner?.full_name ?? "Unknown",
        photo_path: owner?.photo_path ?? null,
        wanted_level: owner?.wanted_level ?? null,
        national_id_expiry_date: owner?.national_id_expiry_date ?? null,
        driver_license_expiry_date: owner?.driver_license_expiry_date ?? null,
      };
    });

    const documentRows = [...new Map([...(docsRes.data ?? []), ...(numberDocsRes.data ?? [])].map((d) => [d.id, d])).values()];
    const documents: SearchDocument[] = documentRows.filter((d) => {
      const owner = d.people;
      return searchIdentificationDocuments([d], term, { id: d.person_id ?? "", national_id: owner?.national_id, driver_license_number: owner?.driver_license_number }).length > 0;
    }).map((d) => ({
      id: d.id,
      file_name: d.file_name,
      document_type: d.document_type,
      person_id: d.person_id ?? "",
      person_name: (d.people as { full_name: string } | null)?.full_name ?? "Unknown",
    }));

    const reports: SearchReport[] = (reportsRes.data ?? []).map((r) => ({
      id: r.id,
      report_number: r.report_number,
      report_type: r.report_type,
      incident_date: r.incident_date,
      location: r.location,
      officer_name: r.officer_name,
      status: r.status,
      person_id: r.person_id,
      person_name: (r.people as { full_name: string } | null)?.full_name ?? "Unknown",
    }));

    const tickets: SearchTicket[] = (ticketsRes.data ?? []).map((t) => ({
      id: t.id,
      ticket_number: t.ticket_number,
      violation: t.violation,
      violation_date: t.violation_date,
      location: t.location,
      plate_number: t.plate_number,
      officer_name: t.officer_name,
      status: t.status,
      person_id: t.person_id,
      person_name: (t.people as { full_name: string } | null)?.full_name ?? "Unknown",
    }));

    const warnings: SearchWarning[] = (warningsRes.data ?? []).map((w) => ({
      id: w.id,
      warning_number: w.warning_number,
      warning_type: w.warning_type,
      issued_date: w.issued_date,
      location: w.location,
      officer_name: w.officer_name,
      person_id: w.person_id,
      person_name: (w.people as { full_name: string } | null)?.full_name ?? "Unknown",
    }));

    // Load the same person-scoped overview for name and matched vehicle owners.
    const personIds = [...new Set([...(peopleRes.data ?? []).map((p) => p.id), ...vehicles.map((v) => v.person_id)])];
    const matchedPeople = await loadOwners(supabase, personIds);
    return scopeSearchResults({
      people: matchedPeople,
      cases,
      vehicles,
      documents,
      reports,
      tickets,
      warnings,
    }, data.scope);
  });
