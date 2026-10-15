import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { getCase } from "@/lib/cases.functions";
import { Button } from "@/components/ui-bits";
import { caseStatusBadgeClass } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/cases_/$id_/print")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["case", params.id],
      queryFn: () => getCase({ data: { id: params.id } }),
    }),
  head: () => ({
    meta: [
      { title: "Case Summary (Print) — People Registry" },
      { name: "description", content: "Printable case summary with offense, status, timeline, documents and notes." },
      { property: "og:title", content: "Case Summary (Print) — People Registry" },
      { property: "og:description", content: "Printable case summary for court filing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: () => <div className="page-shell text-sm text-destructive">Could not load this case.</div>,
  component: PrintPage,
});

function PrintPage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery({
    queryKey: ["case", id],
    queryFn: () => getCase({ data: { id } }),
  });
  const { record, person, history, documents } = data;
  const today = new Date().toISOString().slice(0, 10);
  const notes = history.filter((h) => h.entry_type === "note");
  const row = (label: string, value: string | null | undefined) => (
    <tr>
      <th className="w-48 border border-border px-3 py-1.5 text-left font-semibold">{label}</th>
      <td className="border border-border px-3 py-1.5">{value || "—"}</td>
    </tr>
  );

  return (
    <div className="mx-auto max-w-3xl bg-background p-8 text-sm text-foreground">
      <div className="mb-6 flex gap-3 print:hidden">
        <Link to="/cases/$id" params={{ id }} className="text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Back to case
        </Link>
        <Button className="ml-auto" onClick={() => window.print()}>Print</Button>
      </div>

      <h1 className="text-2xl font-bold">Case summary</h1>
      <p className="text-muted-foreground">Prepared {today}</p>

      <h2 className="mt-6 text-base font-bold uppercase tracking-wide">Case</h2>
      <table className="mt-2 w-full border-collapse">
        <tbody>
          {row("Person", person?.full_name)}
          {row("Offense", record.offense)}
          {row("Offense date", record.offense_date)}
          {row("Case number", record.case_number)}
          {row("Court", record.jurisdiction)}
          {row("Status", record.status)}
          {row("Sentence Date (Jail Time)", record.sentence)}
          {record.closed_at && row("Closed", `${record.closed_at}${record.closure_reason ? ` — ${record.closure_reason}` : ""}`)}
        </tbody>
      </table>

      <h2 className="mt-6 text-base font-bold uppercase tracking-wide">Timeline</h2>
      {history.length === 0 ? (
        <p className="mt-2">No entries.</p>
      ) : (
        <table className="mt-2 w-full border-collapse">
          <thead>
            <tr>
              <th className="border border-border px-3 py-1.5 text-left">Date</th>
              <th className="border border-border px-3 py-1.5 text-left">Type</th>
              <th className="border border-border px-3 py-1.5 text-left">Details</th>
            </tr>
          </thead>
          <tbody>
            {history.map((h) => (
              <tr key={h.id} className="align-top">
                <td className="whitespace-nowrap border border-border px-3 py-1.5">
                  {h.status_date ?? new Date(h.created_at).toLocaleDateString()}
                </td>
                <td className="border border-border px-3 py-1.5">
                  {h.entry_type === "note" ? "Note" : h.entry_type === "closure" ? "Closure" : "Status"}
                </td>
                <td className="whitespace-pre-wrap border border-border px-3 py-1.5">
                  {[h.entry_type !== "note" && h.status, h.sentence && `Sentence Date (Jail Time): ${h.sentence}`, h.notes]
                    .filter(Boolean)
                    .join("\n")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 className="mt-6 text-base font-bold uppercase tracking-wide">Documents</h2>
      {documents.length === 0 ? (
        <p className="mt-2">No linked documents.</p>
      ) : (
        <table className="mt-2 w-full border-collapse">
          <thead>
            <tr>
              <th className="border border-border px-3 py-1.5 text-left">Type</th>
              <th className="border border-border px-3 py-1.5 text-left">File</th>
              <th className="border border-border px-3 py-1.5 text-left">Dated</th>
              <th className="border border-border px-3 py-1.5 text-left">Validity</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((d) => (
              <tr key={d.id}>
                <td className="border border-border px-3 py-1.5">{d.document_type ?? "—"}</td>
                <td className="border border-border px-3 py-1.5">{d.file_name}</td>
                <td className="border border-border px-3 py-1.5">{d.document_date ?? "—"}</td>
                <td className="border border-border px-3 py-1.5">
                  {d.expiry_date ? `${d.expiry_date < today ? "Expired" : "Valid until"} ${d.expiry_date}` : "No expiry"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 className="mt-6 text-base font-bold uppercase tracking-wide">Case notes</h2>
      {notes.length === 0 ? (
        <p className="mt-2">No notes.</p>
      ) : (
        <ul className="mt-2 space-y-3">
          {notes.map((n) => (
            <li key={n.id}>
              <p className="font-semibold">{n.status_date ?? new Date(n.created_at).toLocaleDateString()}</p>
              <p className="whitespace-pre-wrap">{n.notes}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
