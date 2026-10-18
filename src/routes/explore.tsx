// ============= Full file contents =============
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PersonPhoto } from "@/components/person-photo";
import { wantedClass, wantedLabel } from "@/lib/wanted";

export const Route = createFileRoute("/explore")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Public records — SNID Registry" },
      {
        name: "description",
        content:
          "Search the public side of the SNID Registry for people — names, cities, photos and wanted levels. Full records are available to signed-in staff only.",
      },
      { property: "og:title", content: "Public records — SNID Registry" },
      {
        property: "og:description",
        content:
          "Search the public side of the SNID Registry for people — names, cities, photos and wanted levels.",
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

function PublicRecordsPage() {
  const [people, setPeople] = useState<DirPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [term, setTerm] = useState("");
  const [wantedFilter, setWantedFilter] = useState("all");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const p = await supabase
          .from("public_directory_people")
          .select("*")
          .order("full_name")
          .limit(1000);
        if (!active) return;
        if (p.error) throw p.error;
        setPeople((p.data ?? []) as DirPerson[]);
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

  const nothing = !loading && !error && filteredPeople.length === 0;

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
              Search for people by name or city. Photos, wanted levels, criminal cases and vehicles
              for each person are shown on their profile. ID numbers, addresses, contact details,
              family links and documents are kept private and available to signed-in staff only.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search person by name or city…"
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
            </div>
          </div>
        </section>

        <section className="page-shell py-10">
          {loading && <p className="text-sm text-muted-foreground">Loading people…</p>}
          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </p>
          )}
          {nothing && (
            <p className="text-sm text-muted-foreground">
              No people match your search or filter.
            </p>
          )}

          {filteredPeople.length > 0 && (
            <div>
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
        </section>
      </main>

      <footer className="border-t border-border bg-card">
        <div className="page-shell py-6 text-sm text-muted-foreground">SNID Registry — public records</div>
      </footer>
    </div>
  );
}
