import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PersonPhoto } from "@/components/person-photo";
import { wantedClass, wantedLabel } from "@/lib/wanted";
import { caseStatusBadgeClass } from "@/lib/utils";

export const Route = createFileRoute("/explore_/$id")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Public person profile — SNID Registry" },
    { name: "description", content: "Public person information, criminal cases and vehicles in SNID Registry." },
    { property: "og:title", content: "Public person profile — SNID Registry" },
    { property: "og:description", content: "View a person's public information, criminal cases and vehicles." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: PublicPersonPage,
});

function PublicPersonPage() {
  const { id } = Route.useParams();
  const { data, isPending, error } = useQuery({
    queryKey: ["public-person", id],
    queryFn: async () => {
      // Only the approved public views are used, never staff record tables.
      const [person, cases, vehicles] = await Promise.all([
        supabase.from("public_directory_people").select("full_name, first_name, middle_name, last_name, city, photo_path, wanted_level").eq("id", id).maybeSingle(),
        supabase.from("public_directory_cases").select("id, offense, case_number, jurisdiction, status").eq("person_id", id).order("case_number"),
        supabase.from("public_directory_vehicles").select("id, plate_number, make, model, year, color").eq("person_id", id).order("plate_number"),
      ]);
      if (person.error) throw person.error;
      if (cases.error) throw cases.error;
      if (vehicles.error) throw vehicles.error;
      return { person: person.data, cases: cases.data ?? [], vehicles: vehicles.data ?? [] };
    },
  });
  const person = data?.person;
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="page-shell flex flex-wrap items-center justify-between gap-4 py-4">
          <Link to="/explore" className="font-semibold text-primary">← Public records</Link>
          <Link to="/wanted" className="text-sm text-muted-foreground">Wanted persons</Link>
        </div>
      </header>
      <main className="page-shell py-8">
        {isPending ? <p role="status" className="text-muted-foreground">Loading person…</p> : error ? (
          <p role="alert" className="text-destructive">Could not load this person. Please try again.</p>
        ) : !person || !data ? <h1 className="text-2xl font-bold">Person not found</h1> : (
          <>
            <div className="flex flex-wrap items-center gap-5 border-b border-border pb-8">
              <PersonPhoto path={person.photo_path} name={person.full_name ?? "Unknown"} size="md" wantedLevel={person.wanted_level} />
              <div className="min-w-0">
                <h1 className="break-words text-3xl font-bold">{person.full_name}</h1>
                <p className="mt-2 text-muted-foreground">{person.city || "No city on file"}</p>
                <span className={`mt-3 inline-block rounded-md border px-2 py-1 text-xs font-semibold ${wantedClass(person.wanted_level)}`}>{wantedLabel(person.wanted_level)}</span>
              </div>
            </div>
            <section className="py-8">
              <h2 className="text-xl font-semibold">Personal information</h2>
              <dl className="mt-4 grid gap-5 sm:grid-cols-3">
                {[["First name", person.first_name], ["Middle name", person.middle_name], ["Last name", person.last_name]].map(([label, value]) => (
                  <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-medium">{value || "—"}</dd></div>
                ))}
              </dl>
            </section>
            <section className="border-t border-border py-8">
              <h2 className="text-xl font-semibold">Criminal cases <span className="text-sm text-muted-foreground">({data.cases.length})</span></h2>
              {!data.cases.length ? <p className="mt-4 text-sm text-muted-foreground">No public cases on file.</p> : (
                <ul className="mt-4 divide-y divide-border">{data.cases.map((record) => (
                  <li key={record.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                    <div className="min-w-0"><h3 className="break-words font-medium">{record.offense}</h3><p className="mt-1 break-words text-sm text-muted-foreground">{record.case_number || "No case number"}{record.jurisdiction ? ` · ${record.jurisdiction}` : ""}</p></div>
                    <span className={caseStatusBadgeClass(record.status)}>{record.status || "—"}</span>
                  </li>
                ))}</ul>
              )}
            </section>
            <section className="border-t border-border py-8">
              <h2 className="text-xl font-semibold">Vehicle information <span className="text-sm text-muted-foreground">({data.vehicles.length})</span></h2>
              {!data.vehicles.length ? <p className="mt-4 text-sm text-muted-foreground">No public vehicles on file.</p> : (
                <ul className="mt-4 divide-y divide-border">{data.vehicles.map((vehicle) => (
                  <li key={vehicle.id} className="py-4"><h3 className="break-words font-medium">{vehicle.plate_number || "No plate number"}</h3><p className="mt-1 break-words text-sm text-muted-foreground">{[vehicle.year, vehicle.make, vehicle.model, vehicle.color].filter(Boolean).join(" · ") || "—"}</p></li>
                ))}</ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}