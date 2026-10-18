import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { AppHeader } from "@/components/app-header";
import { PersonPhoto } from "@/components/person-photo";
import { Button } from "@/components/ui-bits";
import { globalSearch } from "@/lib/search.functions";
import { caseStatusBadgeClass } from "@/lib/utils";
import { daysSincePlateExpired, isPlateExpired } from "@/lib/plate-status";
import { AddRecordActions, SavedRecordEditButton } from "@/components/record-actions";

type SearchSearch = { q?: string | undefined };

export const Route = createFileRoute("/_authenticated/search")({
  validateSearch: (search: Record<string, unknown>): SearchSearch => {
    const q = typeof search["q"] === "string" && search["q"] !== "" ? search["q"] : undefined;
    return q !== undefined ? { q } : {};
  },
  loaderDeps: ({ search }) => ({ q: search.q ?? "" }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData({
      queryKey: ["global-search", deps.q],
      queryFn: () => globalSearch({ data: { q: deps.q } }),
    });
  },
  errorComponent: () => (
    <div className="page-shell">
      <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
        Could not run the search. Please try again.
      </p>
    </div>
  ),
  head: () => ({
    meta: [
      { title: "Search — People Registry" },
      { name: "description", content: "Search every person, criminal case and document in the registry at once." },
      { property: "og:title", content: "Search — People Registry" },
      { property: "og:description", content: "Search every person, criminal case and document in the registry at once." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SearchPage,
});

function SearchPage() {
  const { q = "" } = Route.useSearch();
  const fetchSearch = useServerFn(globalSearch);
  const [input, setInput] = useState(q);

  const { data } = useSuspenseQuery({
    queryKey: ["global-search", q],
    queryFn: () => fetchSearch({ data: { q } }),
  });

  const total = data.people.length + data.cases.length + data.vehicles.length + data.documents.length;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="flex-1">
        <div className="page-shell">
          <h1 className="text-2xl font-bold tracking-tight">Search</h1>
          <div className="mt-4"><AddRecordActions /></div>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Find a person, a criminal case, a vehicle or a document across the whole registry.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const term = input.trim();
              window.location.assign(term ? `/search?q=${encodeURIComponent(term)}` : "/search");
            }}
            className="mt-6 flex flex-wrap gap-2"
          >
            <input
              className="field-input max-w-md"
              placeholder="Search a name, ID number, license plate, case number, offense or document…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              autoFocus
            />
            <Button type="submit">Search</Button>
            {q && (
              <Button
                variant="ghost"
                type="button"
                onClick={() => {
                  setInput("");
                  window.location.assign("/search");
                }}
              >
                Clear
              </Button>
            )}
          </form>

          {!q ? (
            <p className="mt-8 rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              Type something above to search.
            </p>
          ) : total === 0 ? (
            <p className="mt-8 rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
              No results for “{q}”.
            </p>
          ) : (
            <div className="mt-8 space-y-8">
              <ResultSection title="People" count={data.people.length}>
                {data.people.map((p) => (
                  <Link
                    key={p.id}
                    to="/people/$id"
                    params={{ id: p.id }}
                    className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <PersonPhoto path={p.photo_path} name={p.full_name} size="sm" wantedLevel={p.wanted_level} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.full_name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[p.city, p.national_id ? `NIRA ${p.national_id}` : null].filter(Boolean).join(" · ") ||
                          "No location on file"}
                      </span>
                    </span>
                  </Link>
                ))}
              </ResultSection>

              <ResultSection title="Cases" count={data.cases.length}>
                {data.cases.map((c) => (
                  <div key={c.id} className="flex items-center gap-2">
                  <Link
                    key={c.id}
                    to="/cases/$id"
                    params={{ id: c.id }}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{c.offense}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {c.person_name}
                        {c.case_number ? ` · Case ${c.case_number}` : ""}
                      </span>
                    </span>
                    {c.status && <span className={caseStatusBadgeClass(c.status)}>{c.status}</span>}
                  </Link>
                  <SavedRecordEditButton personId={c.person_id} recordId={c.id} kind="case" />
                  </div>
                ))}
              </ResultSection>

              <ResultSection title="Vehicles" count={data.vehicles.length}>
                {data.vehicles.map((v) => {
                  const plateExpired = isPlateExpired(v.plate_expiry_date);
                  const expiredDays = daysSincePlateExpired(v.plate_expiry_date);
                  return (
                  <div key={v.id} className="flex items-center gap-2">
                  <Link
                    key={v.id}
                    to="/people/$id"
                    params={{ id: v.person_id }}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <PersonPhoto path={v.photo_path} name={v.person_name} size="sm" wantedLevel={v.wanted_level} />
                    <span className="min-w-0 flex-1">
                      <span className={plateExpired ? "block truncate font-medium text-destructive" : "block truncate font-medium"}>
                        {v.plate_number ?? "No plate number"}
                        {plateExpired ? ` · Plate expired · ${expiredDays} day${expiredDays === 1 ? "" : "s"} since` : ""}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[v.make, v.model, v.year, v.color].filter(Boolean).join(" ")} · {v.person_name}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">Owner →</span>
                  </Link>
                  <SavedRecordEditButton personId={v.person_id} recordId={v.id} kind="vehicle" />
                  </div>
                  );
                })}
              </ResultSection>

              <ResultSection title="Documents" count={data.documents.length}>
                {data.documents.map((d) => (
                  <Link
                    key={d.id}
                    to="/documents/$id"
                    params={{ id: d.id }}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{d.file_name ?? "Untitled document"}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {d.person_name}
                        {d.document_type ? ` · ${d.document_type}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">Open →</span>
                  </Link>
                ))}
              </ResultSection>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function ResultSection({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  if (count === 0) return null;
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {title} · {count}
      </h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}
