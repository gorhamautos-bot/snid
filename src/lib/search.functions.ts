import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { getSupabase } from "@/lib/supabase-user.server";

export type SearchPerson = {
  id: string;
  full_name: string;
  city: string | null;
  national_id: string | null;
  wanted_level: number | null;
  photo_path: string | null;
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
  make: string | null;
  model: string | null;
  year: number | null;
  color: string | null;
  person_name: string;
  photo_path: string | null;
  wanted_level: number | null;
};

export type GlobalSearchResults = {
  people: SearchPerson[];
  cases: SearchCase[];
  vehicles: SearchVehicle[];
  documents: SearchDocument[];
};

const escapeLike = (term: string) => term.replace(/[%_,()]/g, " ");

export const globalSearch = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ q: z.string().trim().max(120).default("") }).parse(data))
  .handler(async ({ data }): Promise<GlobalSearchResults> => {
    const term = data.q.trim();
    if (!term) return { people: [], cases: [], vehicles: [], documents: [] };

    const supabase = getSupabase();
    const like = `%${escapeLike(term)}%`;

    const [peopleRes, casesRes, vehiclesRes, docsRes] = await Promise.all([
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
        .select("id, person_id, plate_number, make, model, year, color, people(full_name, photo_path, wanted_level)")
        .or(`plate_number.ilike.${like},make.ilike.${like},model.ilike.${like},color.ilike.${like}`)
        .order("created_at", { ascending: false })
        .limit(25),
      supabase
        .from("person_files")
        .select("id, person_id, file_name, document_type, people(full_name)")
        .or(`file_name.ilike.${like},document_type.ilike.${like}`)
        .order("created_at", { ascending: false })
        .limit(25),
    ]);

    if (peopleRes.error) throw peopleRes.error;
    if (casesRes.error) throw casesRes.error;
    if (vehiclesRes.error) throw vehiclesRes.error;
    if (docsRes.error) throw docsRes.error;

    const cases: SearchCase[] = (casesRes.data ?? []).map((r) => ({
      id: r.id,
      case_number: r.case_number,
      offense: r.offense,
      status: r.status,
      person_id: r.person_id,
      person_name: (r.people as { full_name: string } | null)?.full_name ?? "Unknown",
    }));

    const docRows = docsRes.data ?? [];
    const docPersonIds = [...new Set(docRows.map((d) => d.person_id).filter((x): x is string => !!x))];
    let docNames = new Map<string, string>();
    if (docPersonIds.length > 0) {
      const { data: names, error: nErr } = await supabase
        .from("people")
        .select("id, full_name")
        .in("id", docPersonIds);
      if (nErr) throw nErr;
      docNames = new Map((names ?? []).map((n) => [n.id, n.full_name]));
    }

    const documents: SearchDocument[] = docRows.map((d) => ({
      id: d.id,
      file_name: d.file_name,
      document_type: d.document_type,
      person_id: d.person_id ?? "",
      person_name: docNames.get(d.person_id ?? "") ?? "Unknown",
    }));

    return {
      people: (peopleRes.data ?? []) as SearchPerson[],
      cases,
      documents,
    };
  });
