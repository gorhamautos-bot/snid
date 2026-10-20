import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { AppHeader } from "@/components/app-header";
import { PersonPhoto } from "@/components/person-photo";
import { Button } from "@/components/ui-bits";
import { globalSearch } from "@/lib/search.functions";
import { caseStatusBadgeClass } from "@/lib/utils";
import { ExpiryStatusNotice } from "@/components/expiry-status";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PersonEditButton } from "@/components/person-edit-button";
import { AddRecordActions, SavedRecordEditButton } from "@/components/record-actions";

type SearchSearch = { q?: string | undefined; scope?: "all" | "vehicles" | undefined };

export const Route = createFileRoute("/_authenticated/search")({
  validateSearch: (search: Record<string, unknown>): SearchSearch => {
    const q = typeof search["q"] === "string" && search["q"] !== "" ? search["q"] : undefined;
    const scope = search["scope"] === "vehicles" ? "vehicles" : "all";
    return { q, scope };
  },
  loaderDeps: ({ search }) => ({ q: search.q ?? "", scope: search.scope ?? "all" }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData({
      queryKey: ["global-search", deps.q, deps.scope],
      queryFn: () => globalSearch({ data: { q: deps.q, scope: deps.scope } }),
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
      { name: "description", content: "Search SNID vehicles by make, model or registration and check plate, NIRA and driver license expiry." },
      { property: "og:title", content: "Search — People Registry" },
      { property: "og:description", content: "Search SNID vehicles by make, model or registration and check plate, NIRA and driver license expiry." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SearchPage,
});

function SearchPage() {
  const { q = "", scope = "all" } = Route.useSearch();
  const fetchSearch = useServerFn(globalSearch);
  const [input, setInput] = useState(q);
  const [selectedScope, setSelectedScope] = useState<"all" | "vehicles">(scope);

  const { data } = useSuspenseQuery({
    queryKey: ["global-search", q, scope],
    queryFn: () => fetchSearch({ data: { q, scope } }),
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
              window.location.assign(`/search?scope=${selectedScope}${term ? `&q=${encodeURIComponent(term)}` : ""}`);
            }}
            className="mt-6 flex flex-wrap gap-2"
          >
            <Select value={selectedScope} onValueChange={(value) => setSelectedScope(value === "vehicles" ? "vehicles" : "all")}>
              <SelectTrigger className="w-44" aria-label="Search category"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All records</SelectItem><SelectItem value="vehicles">Vehicles only</SelectItem></SelectContent>
            </Select>
            <input
              className="field-input max-w-md"
              aria-label={selectedScope === "vehicles" ? "Vehicle make, model or registration number" : "Search registry"}
              placeholder={selectedScope === "vehicles" ? "Make, model or registration number…" : "Name, ID, plate, case or document…"}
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
                  window.location.assign(`/search?scope=${selectedScope}`);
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
                  <div key={p.id} className="flex items-center gap-2">
                  <Link
                    key={p.id}
                    to="/people/$id"
                    params={{ id: p.id }}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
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
                  <PersonEditButton personId={p.id} />
                  </div>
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
                  <PersonEditButton personId={c.person_id} />
                  </div>
                ))}
              </ResultSection>

              <ResultSection title="Vehicles" count={data.vehicles.length}>
                {data.vehicles.map((v) => {
                  return (
                  <div key={v.id} className="flex items-center gap-2">
                  <Link
                    key={v.id}
                    to="/people/$id"
                    params={{ id: v.person_id }}
                    className="flex min-w-0 flex-1 flex-wrap items-start gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <PersonPhoto path={v.photo_path} name={v.person_name} size="sm" wantedLevel={v.wanted_level} />
                    <div className="min-w-0 flex-1">
                      <span className="block break-words font-medium">
                        {v.plate_number ?? "No plate number"}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[v.make, v.model, v.year, v.color].filter(Boolean).join(" ")} · {v.person_name}
                      </span>
                      <div className="mt-2 space-y-1">
                        <ExpiryStatusNotice label="Plate" date={v.plate_expiry_date} />
                        <ExpiryStatusNotice label="NIRA" date={v.national_id_expiry_date} />
                        <ExpiryStatusNotice label="Driver License" date={v.driver_license_expiry_date} />
                      </div>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">Owner →</span>
                  </Link>
                  <div className="flex flex-wrap gap-2"><PersonEditButton personId={v.person_id} /><SavedRecordEditButton personId={v.person_id} recordId={v.id} kind="vehicle" /></div>
                  </div>
                  );
                })}
              </ResultSection>

              <ResultSection title="Documents" count={data.documents.length}>
                {data.documents.map((d) => (
                  <div key={d.id} className="flex items-center gap-2">
                  <Link
                    key={d.id}
                    to="/documents/$id"
                    params={{ id: d.id }}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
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
                  <PersonEditButton personId={d.person_id} />
                  </div>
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
