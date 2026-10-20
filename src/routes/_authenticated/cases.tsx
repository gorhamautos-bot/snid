import { TicketRetentionNotice } from "@/components/ticket-retention-notice";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { listCases } from "@/lib/people.functions";
import { listExpiringCourtDocs } from "@/lib/cases.functions";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";
import { caseStatusBadgeClass } from "@/lib/utils";
import { PersonEditButton } from "@/components/person-edit-button";
import { AddRecordActions, SavedRecordEditButton } from "@/components/record-actions";

type CasesSearch = {
  q?: string | undefined;
  status?: string | undefined;
  doc?: string | undefined;
};

export const Route = createFileRoute("/_authenticated/cases")({
  validateSearch: (s: Record<string, unknown>): CasesSearch => ({
    q: typeof s["q"] === "string" && s["q"] ? s["q"] : undefined,
    status: typeof s["status"] === "string" && s["status"] ? s["status"] : undefined,
    doc: typeof s["doc"] === "string" && s["doc"] ? s["doc"] : undefined,
  }),
  loaderDeps: ({ search }) => ({ q: search.q ?? "", status: search.status ?? "", doc: search.doc ?? "" }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["cases", deps.q, deps.status, deps.doc],
      queryFn: () => listCases({ data: { search: deps.q, status: deps.status, doc: deps.doc } }),
    }),
  head: () => ({
    meta: [
      { title: "Cases — People Registry" },
      { name: "description", content: "Follow every criminal case by date, offense, status and sentence." },
      { property: "og:title", content: "Cases — People Registry" },
      { property: "og:description", content: "Criminal case tracking." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CasesPage,
});

function CasesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="page-shell flex-1">
        <h1 className="text-2xl font-bold tracking-tight">Cases</h1>
        <div className="mt-4"><AddRecordActions /></div>
        <p className="mt-1 text-sm text-muted-foreground">Track every criminal case in one place.</p>
        <TicketRetentionNotice />
        <CasesSection />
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
                    <PersonEditButton personId={r.person_id} />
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

