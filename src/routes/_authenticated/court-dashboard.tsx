import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getCourtDashboard, type CourtDashCase } from "@/lib/cases.functions";
import { addCourt, deleteCourt, listCourts } from "@/lib/courts.functions";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";
import { Input } from "@/components/ui/input";

const dashQuery = () => queryOptions({ queryKey: ["court-dashboard"], queryFn: () => getCourtDashboard() });
const courtsQuery = () => queryOptions({ queryKey: ["courts"], queryFn: () => listCourts() });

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
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(dashQuery()),
      context.queryClient.ensureQueryData(courtsQuery()),
    ]),
  errorComponent: ({ error }) => <div role="alert" className="p-8">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="p-8">Not found.</div>,
  component: CourtDashboardPage,
});

function CaseList({ title, tone, cases }: { title: string; tone: string; cases: CourtDashCase[] }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="flex items-center justify-between">
        <span className={tone}>{title}</span>
        <span className="text-2xl font-bold">{cases.length}</span>
      </div>
      <ul className="mt-2 space-y-1 text-sm">
        {cases.map((c) => (
          <li key={c.id}>
            <Link to="/cases/$id" params={{ id: c.id }} className="hover:underline">
              {c.case_number ?? c.offense}
            </Link>
            <span className="text-muted-foreground"> · {c.person_name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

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
  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="page-shell py-8">
        <h1 className="text-2xl font-bold tracking-tight">Courts dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage your court list and see each court's cases and document expiry dates.</p>
        <div className="mt-4">
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search court, case number, offense, person or document…"
            className="max-w-md"
          />
        </div>
        {groups.length === 0 && (
          <p className="mt-6 text-sm text-muted-foreground">{term ? "No courts, cases or documents match that search." : "No cases yet."}</p>
        )}
        <div className="mt-6 space-y-6">
          {groups.map((g) => (
            <section key={g.court} className="rounded-xl border border-border bg-card p-4">
              <h2 className="text-lg font-semibold">{g.court}</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <CaseList title="PENDING" tone="badge-status-pending" cases={g.pending} />
                <CaseList title="OPEN" tone="badge-status-open" cases={g.open} />
                <CaseList title="CLOSED" tone="badge-status-closed" cases={g.closed} />
              </div>
              <h3 className="mt-4 text-sm font-semibold">Documents by expiry date</h3>
              {g.docs.length === 0 ? (
                <p className="text-sm text-muted-foreground">No documents.</p>
              ) : (
                <ul className="mt-2 divide-y divide-border text-sm">
                  {g.docs.map((d) => (
                    <li key={d.id} className="flex flex-wrap gap-3 py-1.5">
                      <span className={d.expired ? "w-32 font-medium text-destructive" : "w-32"}>
                        {d.expiry_date ? `${d.expired ? "Expired" : "Expires"} ${d.expiry_date}` : "No expiry"}
                      </span>
                      <Link to="/documents/$id" params={{ id: d.id }} className="hover:underline">{d.file_name}</Link>
                      <span className="text-muted-foreground">{d.document_type ?? ""}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
        <CourtList />
      </main>
    </div>
  );
}

function CourtList() {
  const { data: courts } = useSuspenseQuery(courtsQuery());
  const qc = useQueryClient();
  const add = useServerFn(addCourt);
  const del = useServerFn(deleteCourt);
  const [form, setForm] = useState({ name: "", jurisdiction: "", case_prefix: "" });
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await add({ data: form });
      setForm({ name: "", jurisdiction: "", case_prefix: "" });
      await qc.invalidateQueries({ queryKey: ["courts"] });
      await qc.invalidateQueries({ queryKey: ["court-dashboard"] });
      toast.success("Court added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add court");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold">Court list</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Keep a list of courts with their jurisdictions and case number prefixes for reference.
      </p>
      <form onSubmit={submit} className="mt-4 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-4 sm:items-end">
        <div>
          <label className="field-label" htmlFor="ct-name">Court name</label>
          <input id="ct-name" required className="field-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <div>
          <label className="field-label" htmlFor="ct-jur">Jurisdiction</label>
          <input id="ct-jur" required className="field-input" value={form.jurisdiction} onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })} />
        </div>
        <div>
          <label className="field-label" htmlFor="ct-prefix">Case number prefix</label>
          <input id="ct-prefix" required placeholder="e.g. MOG-" className="field-input" value={form.case_prefix} onChange={(e) => setForm({ ...form, case_prefix: e.target.value })} />
        </div>
        <Button type="submit" disabled={busy}>{busy ? "Adding…" : "Add court"}</Button>
      </form>
      <div className="mt-6 overflow-x-auto rounded-xl border border-border bg-card">
        {courts.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No courts yet. Add one above.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Court</th>
                <th className="px-4 py-3 font-semibold">Jurisdiction</th>
                <th className="px-4 py-3 font-semibold">Case prefix</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {courts.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3">{c.jurisdiction}</td>
                  <td className="px-4 py-3 font-mono text-xs">{c.case_prefix}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      variant="outline"
                      onClick={async () => {
                        await del({ data: { id: c.id } });
                        await qc.invalidateQueries({ queryKey: ["courts"] });
                      }}
                    >
                      Remove
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
