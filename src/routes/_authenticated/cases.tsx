import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { listCases } from "@/lib/people.functions";
import { listExpiringCourtDocs } from "@/lib/cases.functions";
import { addCourt, deleteCourt, listCourts } from "@/lib/courts.functions";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";
import { caseStatusBadgeClass } from "@/lib/utils";

type CasesSearch = {
  q?: string | undefined;
  status?: string | undefined;
  doc?: string | undefined;
  tab?: "cases" | "courts" | undefined;
};

export const Route = createFileRoute("/_authenticated/cases")({
  validateSearch: (s: Record<string, unknown>): CasesSearch => ({
    q: typeof s["q"] === "string" && s["q"] ? s["q"] : undefined,
    status: typeof s["status"] === "string" && s["status"] ? s["status"] : undefined,
    doc: typeof s["doc"] === "string" && s["doc"] ? s["doc"] : undefined,
    tab: s["tab"] === "courts" ? "courts" : undefined,
  }),
  loaderDeps: ({ search }) => ({ q: search.q ?? "", status: search.status ?? "", doc: search.doc ?? "" }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["cases", deps.q, deps.status, deps.doc],
      queryFn: () => listCases({ data: { search: deps.q, status: deps.status, doc: deps.doc } }),
    }),
  head: () => ({
    meta: [
      { title: "Cases & Courts — People Registry" },
      { name: "description", content: "Follow every criminal case by date, offense, status and sentence, and manage the court list." },
      { property: "og:title", content: "Cases & Courts — People Registry" },
      { property: "og:description", content: "Criminal case tracking and the court list in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CasesPage,
});

const courtsQuery = () => queryOptions({ queryKey: ["courts"], queryFn: () => listCourts() });

function CasesPage() {
  const { tab = "cases" } = Route.useSearch();
  const navigate = useNavigate({ from: "/cases" });

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="page-shell flex-1">
        <h1 className="text-2xl font-bold tracking-tight">Cases &amp; courts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Track criminal cases and keep your court list in one place.
        </p>
        <div className="mt-4 flex gap-1 rounded-lg border border-border bg-card p-1 text-sm font-medium w-fit">
          <button
            type="button"
            className={`rounded-md px-4 py-1.5 transition-colors ${tab === "cases" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => navigate({ search: (prev) => ({ ...prev, tab: undefined }) })}
          >
            Cases
          </button>
          <button
            type="button"
            className={`rounded-md px-4 py-1.5 transition-colors ${tab === "courts" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => navigate({ search: (prev) => ({ ...prev, tab: "courts" }) })}
          >
            Courts
          </button>
        </div>
        {tab === "courts" ? <CourtsSection /> : <CasesSection />}
      </main>
    </div>
  );
}

function CasesSection() {
  const { q = "", status = "", doc = "" } = Route.useSearch();
  const navigate = useNavigate({ from: "/cases" });
  const fetchCases = useServerFn(listCases);
  const { data } = useSuspenseQuery({
    queryKey: ["cases", q, status, doc],
    queryFn: () => fetchCases({ data: { search: q, status, doc } }),
  });
  const fetchExpiring = useServerFn(listExpiringCourtDocs);
  const { data: expiring } = useSuspenseQuery({
    queryKey: ["cases", "expiring"],
    queryFn: () => fetchExpiring({ data: { days: 30 } }),
  });
  const [term, setTerm] = useState(q);
  const [docTerm, setDocTerm] = useState(doc);

  return (
    <>
      <p className="mt-6 text-sm text-muted-foreground">
        {data.rows.length} case{data.rows.length === 1 ? "" : "s"}, newest first.
      </p>
      {expiring.length > 0 && (
        <div role="alert" className="mt-6 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm">
          <p className="font-semibold text-destructive">
            Court document alerts: {expiring.filter((e) => !e.expired).length} expiring within 30 days,{" "}
            {expiring.filter((e) => e.expired).length} already expired
          </p>
          <ul className="mt-2 space-y-1">
            {expiring.map((e) => (
              <li key={e.id} className="flex flex-wrap gap-2">
                <span className={e.expired ? "font-medium text-destructive" : "font-medium"}>
                  {e.expired ? "Expired" : "Expires"} {e.expiry_date}
                </span>
                <Link to="/documents/$id" params={{ id: e.id }} className="hover:underline">{e.file_name}</Link>
                <span className="text-muted-foreground">· {e.person_name}</span>
                {e.case_id && (
                  <Link to="/cases/$id" params={{ id: e.case_id }} className="text-primary hover:underline">
                    {e.case_label ?? "Open case"}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <form
        className="mt-6 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          navigate({ search: { q: term || undefined, status: status || undefined, doc: docTerm || undefined } });
        }}
      >
        <input
          className="field-input max-w-xs"
          placeholder="Search offense, case number, court…"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
        <input
          className="field-input max-w-xs"
          placeholder="Search by document (court paper, police report…)"
          aria-label="Search by document"
          value={docTerm}
          onChange={(e) => setDocTerm(e.target.value)}
        />
        <select
          aria-label="Filter by status"
          className="field-input max-w-[200px]"
          value={status}
          onChange={(e) =>
            navigate({ search: { q: q || undefined, status: e.target.value || undefined, doc: doc || undefined } })
          }
        >
          <option value="">All statuses</option>
          {data.statuses.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <Button type="submit">Search</Button>
      </form>

      <div className="mt-6 overflow-x-auto rounded-xl border border-border bg-card">
        {data.rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No cases found.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Person</th>
                <th className="px-4 py-3 font-semibold">Offense</th>
                <th className="px-4 py-3 font-semibold">Case no.</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Sentence Date (Jail Time)</th>
                <th className="px-4 py-3 font-semibold">Docs</th>
                <th className="px-4 py-3 font-semibold">Court papers</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.rows.map((r) => (
                <tr key={r.id} className="hover:bg-secondary/40">
                  <td className="whitespace-nowrap px-4 py-3">{r.offense_date ?? "—"}</td>
                  <td className="px-4 py-3">
                    <Link to="/people/$id" params={{ id: r.person_id }} className="font-medium hover:underline">
                      {r.person_name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{r.offense}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.case_number ?? "—"}</td>
                  <td className="px-4 py-3">
                    {r.status ? (
                      <span className={caseStatusBadgeClass(r.status)}>
                        {r.status}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3">{r.sentence ?? "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.document_count}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs">
                    {r.court_valid + r.court_expired === 0 ? (
                      <span className="text-muted-foreground">—</span>
                    ) : (
                      <span className="flex gap-1">
                        {r.court_valid > 0 && (
                          <span className="rounded-md bg-primary/10 px-2 py-0.5 font-medium text-primary">{r.court_valid} valid</span>
                        )}
                        {r.court_expired > 0 && (
                          <span className="rounded-md bg-destructive/10 px-2 py-0.5 font-medium text-destructive">{r.court_expired} expired</span>
                        )}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Link to="/cases/$id" params={{ id: r.id }} className="font-medium text-primary hover:underline">
                      Open case
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

function CourtsSection() {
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
      toast.success("Court added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add court");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <p className="mt-6 text-sm text-muted-foreground">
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
    </>
  );
}
