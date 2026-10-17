import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getCourtDashboard } from "@/lib/cases.functions";
import { AppHeader } from "@/components/app-header";
import { Input } from "@/components/ui/input";

const dashQuery = () => queryOptions({ queryKey: ["court-dashboard"], queryFn: () => getCourtDashboard() });

export const Route = createFileRoute("/_authenticated/court-dashboard")({
  head: () => ({
    meta: [
      { title: "Courts dashboard — People Registry" },
      { name: "description", content: "Pending, open and closed cases plus document expiry dates for each court." },
      { property: "og:title", content: "Courts dashboard — People Registry" },
      { property: "og:description", content: "Per-court overview of cases and document expiry dates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(dashQuery()),
  errorComponent: ({ error }) => <div role="alert" className="p-8">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="p-8">Not found.</div>,
  component: CourtDashboardPage,
});

const matches = (term: string, ...fields: (string | null | undefined)[]) =>
  fields.some((f) => (f ?? "").toLowerCase().includes(term));

function CourtDashboardPage() {
  const { data } = useSuspenseQuery(dashQuery());
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const groups = data
    .map((g) => {
      if (!term) return g;
      if (matches(term, g.court)) return g;
      const pending = g.pending.filter((c) => matches(term, c.case_number, c.offense, c.person_name));
      const open = g.open.filter((c) => matches(term, c.case_number, c.offense, c.person_name));
      const closed = g.closed.filter((c) => matches(term, c.case_number, c.offense, c.person_name));
      const docs = g.docs.filter((d) => matches(term, d.file_name, d.document_type));
      return { ...g, pending, open, closed, docs };
    })
    .filter((g) => !term || matches(term, g.court) || g.pending.length + g.open.length + g.closed.length + g.docs.length > 0);
  const resultCount = groups.reduce(
    (sum, g) => sum + g.pending.length + g.open.length + g.closed.length + g.docs.length,
    0,
  );
  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="page-shell py-8">
        <h1 className="text-2xl font-bold tracking-tight">Courts dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">See each court's cases and document expiry dates.</p>
        <div className="mt-4">
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search court, case number, offense, person or document…"
            className="max-w-md"
          />
        </div>
        {term && (
          <p className="mt-3 text-sm text-muted-foreground">
            {resultCount > 0
              ? `${resultCount} result${resultCount === 1 ? "" : "s"} found for “${q.trim()}”.`
              : `No results found for “${q.trim()}”.`}
          </p>
        )}
        {groups.length === 0 && !term && <p className="mt-6 text-sm text-muted-foreground">No cases yet.</p>}
      </main>
    </div>
  );
}
