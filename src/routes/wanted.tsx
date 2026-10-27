import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PersonPhoto } from "@/components/person-photo";
import { wantedClass, wantedLabel } from "@/lib/wanted";
import {
  emptyWantedFilters,
  filterWantedPosters,
  posterAge,
  WANTED_CATEGORIES,
  type PublicWantedPoster,
} from "@/lib/wanted-posters";

export const Route = createFileRoute("/wanted")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Wanted persons — SNID Registry" },
      {
        name: "description",
        content:
          "Search officially published wanted persons notices by name, case number or poster ID. Photos, public case details and printable posters.",
      },
      { property: "og:title", content: "Wanted persons — SNID Registry" },
      {
        property: "og:description",
        content: "Search officially published wanted persons notices by name, case number or poster ID.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WantedSearchPage,
});

const CASE_STATUSES = ["PENDING", "OPEN", "CLOSED"];

function WantedSearchPage() {
  const [filters, setFilters] = useState(emptyWantedFilters);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const { data, isPending, error } = useQuery({
    queryKey: ["public-wanted-posters"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("public_wanted_posters")
        .select("*")
        .order("published_at", { ascending: false })
        .limit(1000);
      if (error) throw error;
      return (data ?? []) as PublicWantedPoster[];
    },
  });

  const departments = useMemo(
    () => [...new Set((data ?? []).map((p) => p.issuing_department))].sort(),
    [data],
  );

  const hasSearch =
    filters.q.trim() !== "" ||
    filters.category !== "" ||
    filters.department !== "" ||
    filters.city.trim() !== "" ||
    filters.minAge.trim() !== "" ||
    filters.maxAge.trim() !== "" ||
    filters.publishedFrom !== "" ||
    filters.publishedTo !== "" ||
    filters.caseStatus !== "" ||
    filters.plate.trim() !== "";

  const results = useMemo(
    () => (hasSearch ? filterWantedPosters(data ?? [], filters) : []),
    [data, filters, hasSearch],
  );

  const set = (key: keyof typeof emptyWantedFilters) => (value: string) =>
    setFilters((f) => ({ ...f, [key]: value }));

  const inputCls =
    "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-card print:hidden">
        <div className="page-shell flex flex-wrap items-center gap-4 py-4">
          <Link to="/welcome" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              PR
            </span>
            <span className="text-base font-bold tracking-tight">SNID Registry</span>
          </Link>
          <span className="rounded-full bg-destructive/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-destructive">
            Wanted persons
          </span>
          <nav className="ml-auto flex items-center gap-5 text-sm font-medium">
            <Link to="/explore" className="text-muted-foreground transition-colors hover:text-foreground">
              Public records
            </Link>
            <Link to="/auth" className="text-muted-foreground transition-colors hover:text-foreground">
              Staff sign in
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="border-b border-border bg-card">
          <div className="page-shell py-10">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Wanted persons</h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
              Officially published wanted notices. Search by full or partial name, case number or
              poster ID — no account needed. Open a poster to view, print, download or share it.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={filters.q}
                onChange={(e) => set("q")(e.target.value)}
                placeholder="Name, case number or poster ID…"
                aria-label="Search wanted persons"
                className={`${inputCls} max-w-md`}
              />
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="h-10 rounded-lg border border-input bg-card px-4 text-sm font-semibold transition-colors hover:bg-secondary"
              >
                {showAdvanced ? "Hide filters" : "Advanced search"}
              </button>
            </div>

            {showAdvanced && (
              <div className="mt-4 grid gap-3 rounded-xl border border-border bg-background p-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Category
                  <select value={filters.category} onChange={(e) => set("category")(e.target.value)} className={`${inputCls} mt-1`}>
                    <option value="">All categories</option>
                    {WANTED_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Issuing department
                  <select value={filters.department} onChange={(e) => set("department")(e.target.value)} className={`${inputCls} mt-1`}>
                    <option value="">All departments</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  City
                  <input value={filters.city} onChange={(e) => set("city")(e.target.value)} placeholder="City…" className={`${inputCls} mt-1`} />
                </label>
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Case status
                  <select value={filters.caseStatus} onChange={(e) => set("caseStatus")(e.target.value)} className={`${inputCls} mt-1`}>
                    <option value="">Any status</option>
                    {CASE_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Age from
                  <input type="number" min={0} max={120} value={filters.minAge} onChange={(e) => set("minAge")(e.target.value)} className={`${inputCls} mt-1`} />
                </label>
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Age to
                  <input type="number" min={0} max={120} value={filters.maxAge} onChange={(e) => set("maxAge")(e.target.value)} className={`${inputCls} mt-1`} />
                </label>
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Published from
                  <input type="date" value={filters.publishedFrom} onChange={(e) => set("publishedFrom")(e.target.value)} className={`${inputCls} mt-1`} />
                </label>
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Published to
                  <input type="date" value={filters.publishedTo} onChange={(e) => set("publishedTo")(e.target.value)} className={`${inputCls} mt-1`} />
                </label>
                <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:col-span-2">
                  Plate number
                  <input value={filters.plate} onChange={(e) => set("plate")(e.target.value)} placeholder="Vehicle plate…" className={`${inputCls} mt-1`} />
                </label>
              </div>
            )}
          </div>
        </section>

        <section className="page-shell py-10">
          {isPending && <p className="text-sm text-muted-foreground">Loading notices…</p>}
          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              Could not load wanted notices. Please try again.
            </p>
          )}
          {!isPending && !error && !hasSearch && (
            <p className="text-sm text-muted-foreground">
              Type a name, case number or poster ID above — or open Advanced search for more filters.
            </p>
          )}
          {hasSearch && !isPending && results.length === 0 && (
            <p className="text-sm text-muted-foreground">No published wanted notices match your search.</p>
          )}

          {results.length > 0 && (
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                Matching notices <span className="text-sm font-normal text-muted-foreground">({results.length})</span>
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {results.map((p) => (
                  <li key={p.id} className="rounded-xl border border-border bg-card transition-colors hover:border-destructive/40">
                    <Link to="/wanted/$posterId" params={{ posterId: p.id }} className="flex items-center gap-4 p-4" aria-label={`View wanted poster for ${p.full_name}`}>
                      <PersonPhoto path={p.photo_path} name={p.full_name ?? "Unknown"} size="md" wantedLevel={p.wanted_level} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{p.full_name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {p.category} · {p.city || "—"}
                          {posterAge(p) !== null ? ` · Age ${posterAge(p)}` : ""}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">{p.poster_number}</p>
                        <span
                          title={wantedLabel(p.wanted_level)}
                          className={`mt-1 inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${wantedClass(p.wanted_level)}`}
                        >
                          {wantedLabel(p.wanted_level)}
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-border bg-card print:hidden">
        <div className="page-shell py-6 text-sm text-muted-foreground">SNID Registry — wanted persons</div>
      </footer>
    </div>
  );
}
