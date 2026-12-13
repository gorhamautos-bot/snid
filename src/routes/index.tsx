import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/app-header";
import { summarizePeopleAges } from "@/lib/person-age";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Home — People Registry" },
      {
        name: "description",
        content:
          "People Registry home: browse personal records, track criminal cases, manage courts and documents.",
      },
      { property: "og:title", content: "Home — People Registry" },
      {
        property: "og:description",
        content:
          "People Registry home: browse personal records, track criminal cases, manage courts and documents.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomePage,
});

async function countRows(table: "people" | "criminal_records" | "courts" | "person_files") {
  const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true });
  if (error) throw error;
  return count ?? 0;
}

function useCount(key: string, table: "people" | "criminal_records" | "courts" | "person_files") {
  return useQuery({
    queryKey: ["home-count", key],
    queryFn: () => countRows(table),
    staleTime: 60_000,
    retry: 1,
  });
}

function StatCard({ label, value }: { label: string; value: number | undefined }) {
  return (
    <div className="rounded-xl border border-border bg-card px-5 py-4">
      <p className="text-2xl font-bold tabular-nums tracking-tight">
        {value === undefined ? "—" : value.toLocaleString()}
      </p>
      <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
    </div>
  );
}

async function loadPeopleAgeSummary() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: roles, error: roleError } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  if (roleError) throw roleError;
  if (!roles?.some(({ role }) => ["admin", "manager", "supervisor", "user"].includes(role))) return null;
  const people: { date_of_birth: string | null; date_of_death: string | null }[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from("people")
      .select("date_of_birth, date_of_death").order("id").range(offset, offset + 499);
    if (error) throw error;
    people.push(...data);
    if (data.length < 500) break;
  }
  return summarizePeopleAges(people);
}

function PeopleAgeCard() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["home-people-age-summary"],
    queryFn: loadPeopleAgeSummary,
    staleTime: 60_000,
    retry: 1,
  });
  return (
    <div className="rounded-xl border border-border bg-card px-5 py-4" aria-label="People and ages summary">
      <p className="text-2xl font-bold tabular-nums tracking-tight">{data ? data.total.toLocaleString() : "—"}</p>
      <p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">People & ages</p>
      <p className="mt-2 text-sm text-muted-foreground" role="status">
        {isPending ? "Loading ages…" : isError ? "Summary unavailable" : !data ? "Staff only" :
          data.youngest === null ? "No ages recorded" : `Ages ${data.youngest}–${data.oldest} years`}
      </p>
      {data && <p className="mt-1 text-xs text-muted-foreground">Total registered people{data.unknown > 0 ? ` · ${data.unknown} ages not set` : ""}</p>}
      <Link to="/people" className="mt-2 inline-block text-sm font-semibold text-primary hover:underline">View people and ages →</Link>
    </div>
  );
}

const SECTIONS = [
  {
    to: "/people",
    title: "Registry",
    description:
      "Every person's record: names, dates, contact details, address, family links and profile pictures.",
    cta: "Open the registry",
  },
  {
    to: "/cases",
    title: "Cases & courts",
    description:
      "Track each criminal case by offense, status and sentence, find cases by their court documents, and manage your court list.",
    cta: "View cases",
  },
  {
    to: "/court-dashboard",
    title: "Courts dashboard",
    description:
      "Manage your court list and see pending, open and closed cases per court, with documents sorted by expiry date.",
    cta: "Open dashboard",
  },
  {
    to: "/people",
    title: "Documents",
    description:
      "Find a person, open their profile and view attached documents. Available to authorized staff only.",
    cta: "Find person documents",
  },
  {
    to: "/people",
    title: "People’s ages",
    description:
      "See each person’s age alongside their date of birth in the staff registry, then open their full profile.",
    cta: "View people’s ages",
  },
];

function HomePage() {
  const people = useCount("people", "people");
  const cases = useCount("cases", "criminal_records");
  const courts = useCount("courts", "courts");

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="flex-1">
        <section className="border-b border-border bg-card">
          <div className="page-shell py-14 sm:py-20">
            <div className="max-w-2xl">
              <span className="inline-block rounded-full bg-secondary px-3 py-1 text-xs font-semibold uppercase tracking-wide text-secondary-foreground">
                Records · Cases · Courts
              </span>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
                People Registry SNID
              </h1>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                One place for personal records, family relationships, criminal cases and court
                documents — searchable, dated and always up to date.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/people"
                  className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Open the registry
                </Link>
                <Link
                  to="/cases"
                  className="inline-flex items-center justify-center rounded-lg border border-input bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
                >
                  View cases
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="page-shell">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatCard label="People" value={people.data} />
            <StatCard label="Cases" value={cases.data} />
            <StatCard label="Courts" value={courts.data} />
            <PeopleAgeCard />
          </div>
        </section>

        <section className="page-shell pb-16">
          <div className="grid gap-4 sm:grid-cols-2">
            {SECTIONS.map((s) => (
              <Link
                key={s.title}
                to={s.to}
                className="group rounded-xl border border-border bg-card p-6 transition-colors hover:border-ring/50"
              >
                <h2 className="text-lg font-bold tracking-tight">{s.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {s.description}
                </p>
                <span className="mt-4 inline-block text-sm font-semibold text-primary group-hover:underline">
                  {s.cta} →
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t border-border bg-card">
        <div className="page-shell py-6 text-sm text-muted-foreground">People Registry</div>
      </footer>
    </div>
  );
}
