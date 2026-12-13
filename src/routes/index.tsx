import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader, useVisitorSession } from "@/components/app-header";
import { summarizePeopleAges } from "@/lib/person-age";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Home — People Registry" },
      {
        name: "description",
        content:
          "Browse SNID public records, officially published wanted notices and renewal services without an account.",
      },
      { property: "og:title", content: "Home — People Registry" },
      {
        property: "og:description",
        content:
          "Browse SNID public records, officially published wanted notices and renewal services without an account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomePage,
});

async function countRows(table: "people" | "criminal_records" | "courts" | "person_files" | "public_directory_people" | "public_directory_cases" | "public_wanted_posters") {
  const query = table === "public_directory_people" || table === "public_directory_cases" || table === "public_wanted_posters"
    ? supabase.from(table).select("*", { count: "exact", head: true })
    : supabase.from(table).select("id", { count: "exact", head: true });
  const { count, error } = await query;
  if (error) throw error;
  return count ?? 0;
}

function useCount(key: string, table: "people" | "criminal_records" | "courts" | "person_files" | "public_directory_people" | "public_directory_cases" | "public_wanted_posters") {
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

const PUBLIC_SECTIONS = [
  { to: "/explore", title: "Public records", description: "Search people by name or city and open their publicly available profiles.", cta: "Search public records" },
  { to: "/wanted", title: "Wanted persons", description: "Search officially published wanted notices and view, print or share public posters.", cta: "Find wanted persons" },
  { to: "/renewals", title: "Renewals", description: "Start a plate, driver license or NIRA renewal without a staff account.", cta: "View renewals" },
  { to: "/identity-verification", title: "Identity verification", description: "Access the identity verification form without signing in.", cta: "Open verification" },
];

function HomePage() {
  const authed = useVisitorSession();
  const people = useCount(authed ? "people" : "public-people", authed ? "people" : "public_directory_people");
  const cases = useCount(authed ? "cases" : "public-cases", authed ? "criminal_records" : "public_directory_cases");
  const courts = useCount(authed ? "courts" : "public-notices", authed ? "courts" : "public_wanted_posters");

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="flex-1">
        <section className="border-b border-border bg-card">
          <div className="page-shell py-14 sm:py-20">
            <div className="max-w-2xl">
              <span className="inline-block rounded-full bg-secondary px-3 py-1 text-xs font-semibold uppercase tracking-wide text-secondary-foreground">
                Public records · Wanted persons · Renewals
              </span>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
                People Registry SNID
              </h1>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                Search public records, browse wanted notices and access renewal services.
                Everyone is welcome — no account or sign-in is needed to browse.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to={authed ? "/people" : "/explore"}
                  className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  {authed ? "Open the registry" : "Search public records"}
                </Link>
                <Link
                  to={authed ? "/cases" : "/wanted"}
                  className="inline-flex items-center justify-center rounded-lg border border-input bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
                >
                  {authed ? "View cases" : "Wanted persons"}
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="page-shell">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <StatCard label="People" value={people.data} />
            <StatCard label="Cases" value={cases.data} />
            <StatCard label={authed ? "Courts" : "Wanted notices"} value={courts.data} />
            {authed ? <PeopleAgeCard /> : <div className="rounded-xl border border-border bg-card px-5 py-4"><p className="text-2xl font-bold tracking-tight">Everyone</p><p className="mt-0.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Public access</p><p className="mt-2 text-sm text-muted-foreground">No account needed</p></div>}
          </div>
        </section>

        <section className="page-shell pb-16">
          <div className="grid gap-4 sm:grid-cols-2">
            {(authed ? SECTIONS : PUBLIC_SECTIONS).map((s) => (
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
