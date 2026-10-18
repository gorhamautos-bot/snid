import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PersonPhoto } from "@/components/person-photo";
import { wantedClass, wantedLabel } from "@/lib/wanted";
import { caseStatusBadgeClass } from "@/lib/utils";

export const Route = createFileRoute("/explore")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Public records — SNID Registry" },
      {
        name: "description",
        content:
          "Browse the public side of the SNID Registry — people, wanted levels, criminal cases and vehicles. Full records are available to signed-in staff only.",
      },
      { property: "og:title", content: "Public records — SNID Registry" },
      {
        property: "og:description",
        content:
          "Browse the public side of the SNID Registry — people, wanted levels, criminal cases and vehicles.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PublicRecordsPage,
});

type DirPerson = {
  id: string;
  full_name: string;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  photo_path: string | null;
  wanted_level: number | null;
  city: string | null;
};

type DirCase = {
  id: string;
  person_id: string;
  person_name: string;
  wanted_level: number | null;
  offense: string;
  offense_date: string | null;
  case_number: string | null;
  jurisdiction: string | null;
  status: string | null;
};

type DirVehicle = {
  id: string;
  person_id: string;
  person_name: string;
  photo_path: string | null;
  wanted_level: number | null;
  plate_number: string | null;
  make: string | null;
  model: string | null;
  year: string | null;
  color: string | null;
};

function formatDate(value: string | null | undefined) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? value
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function PublicRecordsPage() {
  const [people, setPeople] = useState<DirPerson[]>([]);
  const [cases, setCases] = useState<DirCase[]>([]);
  const [vehicles, setVehicles] = useState<DirVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [term, setTerm] = useState("");
  const [wantedFilter, setWantedFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [p, c, v] = await Promise.all([
          supabase.from("public_directory_people").select("*").order("full_name").limit(1000),
          supabase.from("public_directory_cases").select("*").order("offense_date", { ascending: false, nullsFirst: false }).limit(1000),
          supabase.from("public_directory_vehicles").select("*").order("plate_number").limit(1000),
        ]);
        if (!active) return;
        if (p.error) throw p.error;
        if (c.error) throw c.error;
        if (v.error) throw v.error;
        setPeople((p.data ?? []) as DirPerson[]);
        setCases((c.data ?? []) as DirCase[]);
        setVehicles((v.data ?? []) as DirVehicle[]);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load records");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const q = term.trim().toLowerCase();
  const filteredPeople = useMemo(
    () =>
      people.filter((p) => {
        if (wantedFilter === "none" && p.wanted_level != null) return false;
        if (wantedFilter !== "all" && wantedFilter !== "none" && String(p.wanted_level ?? "") !== wantedFilter) return false;
        if (!q) return true;
        return [p.full_name, p.city].some((v) => (v ?? "").toLowerCase().includes(q));
      }),
    [people, q, wantedFilter],
  );

  const filteredCases = useMemo(
    () =>
      cases.filter((c) => {
        if (statusFilter !== "all" && (c.status ?? "").toUpperCase() !== statusFilter) return false;
        if (!q) return true;
        return [c.offense, c.case_number, c.jurisdiction, c.person_name].some((v) =>
          (v ?? "").toLowerCase().includes(q),
        );
      }),
    [cases, q, statusFilter],
  );

  const filteredVehicles = useMemo(
    () =>
      vehicles.filter((v) => {
        if (wantedFilter === "none" && v.wanted_level != null) return false;
        if (wantedFilter !== "all" && wantedFilter !== "none" && String(v.wanted_level ?? "") !== wantedFilter) return false;
        if (!q) return true;
        return [v.plate_number, v.make, v.model, v.color, v.person_name].some((x) =>
          (x ?? "").toLowerCase().includes(q),
        );
      }),
    [vehicles, q, wantedFilter],
  );

  const nothing = !loading && !error && filteredPeople.length === 0 && filteredCases.length === 0 && filteredVehicles.length === 0;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-card">
        <div className="page-shell flex items-center gap-8 py-4">
          <Link to="/welcome" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              PR
            </span>
            <span className="text-base font-bold tracking-tight">SNID Registry</span>
          </Link>
          <span className="rounded-full bg-secondary px-3 py-1 text-xs font-semibold uppercase tracking-wide text-secondary-foreground">
            Public
          </span>
          <Link
            to="/auth"
            className="ml-auto text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Staff sign in
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <section className="border-b border-border bg-card">
          <div className="page-shell py-10">
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Public records</h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground">
              Browse people, wanted levels, criminal cases and vehicles. ID numbers, addresses,
              contact details, family links and documents are kept private and available to
              signed-in staff only.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search name, city, offense, case number, court or plate…"
                className="h-10 w-full max-w-md rounded-lg border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
              <select
                value={wantedFilter}
                onChange={(e) => setWantedFilter(e.target.value)}
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
                aria-label="Filter by wanted level"
              >
                <option value="all">All wanted levels</option>
                <option value="1">Level 1 · Red (most wanted)</option>
                <option value="2">Level 2 · Orange</option>
                <option value="3">Level 3 · Yellow</option>
                <option value="4">Level 4 · Maroon</option>
                <option value="5">Level 5 · Purple (least wanted)</option>
                <option value="none">Not marked</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
                aria-label="Filter by case status"
              >
                <option value="all">All case statuses</option>
                <option value="PENDING">Pending</option>
                <option value="OPEN">Open</option>
                <option value="CLOSED">Closed</option>
              </select>
            </div>
          </div>
        </section>

        <section className="page-shell py-10">
          {loading && <p className="text-sm text-muted-foreground">Loading records…</p>}
          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </p>
          )}
          {nothing && (
            <p className="text-sm text-muted-foreground">
              No records match your search or filters.
            </p>
          )}

          {filteredPeople.length > 0 && (
            <div className="mb-10">
              <h2 className="text-lg font-bold tracking-tight">
                People <span className="text-sm font-normal text-muted-foreground">({filteredPeople.length})</span>
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredPeople.map((p) => (
                  <li
                    key={p.id}
                    className="rounded-xl border border-border bg-card transition-colors hover:border-primary/40"
                  >
                    <Link to="/explore/$id" params={{ id: p.id }} className="flex items-center gap-4 p-4" aria-label={`View ${p.full_name}`}>
                    <PersonPhoto path={p.photo_path} name={p.full_name} size="md" wantedLevel={p.wanted_level} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{p.full_name}</p>
                      <p className="truncate text-xs text-muted-foreground">{p.city || "—"}</p>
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

          {filteredCases.length > 0 && (
            <div className="mb-10">
              <h2 className="text-lg font-bold tracking-tight">
                Criminal cases <span className="text-sm font-normal text-muted-foreground">({filteredCases.length})</span>
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredCases.map((c) => (
                  <li key={c.id} className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold">{c.offense}</p>
                      <span className={caseStatusBadgeClass(c.status)}>{c.status || "—"}</span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {c.case_number || "No case number"}
                      {c.jurisdiction ? ` · ${c.jurisdiction}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {c.person_name}
                      {c.offense_date ? ` · ${formatDate(c.offense_date)}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {filteredVehicles.length > 0 && (
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                Vehicles <span className="text-sm font-normal text-muted-foreground">({filteredVehicles.length})</span>
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredVehicles.map((v) => (
                  <li
                    key={v.id}
                    className="flex items-center gap-4 rounded-xl border border-border bg-card p-4"
                  >
                    <PersonPhoto path={v.photo_path} name={v.person_name} size="sm" wantedLevel={v.wanted_level} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{v.plate_number || "No plate"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[v.year, v.make, v.model, v.color].filter(Boolean).join(" · ") || "—"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{v.person_name}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-border bg-card">
        <div className="page-shell py-6 text-sm text-muted-foreground">SNID Registry — public records</div>
      </footer>
    </div>
  );
}
