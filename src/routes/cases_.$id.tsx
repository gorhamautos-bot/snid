import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { getCase, updateCaseStatus, linkDocumentToCase } from "@/lib/cases.functions";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";

const STATUSES = ["Charged", "Pending", "Under investigation", "In court", "Convicted", "Acquitted", "Dismissed", "Appealed", "Complete"];

export const Route = createFileRoute("/cases_/$id")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["case", params.id],
      queryFn: () => getCase({ data: { id: params.id } }),
    }),
  head: () => ({
    meta: [
      { title: "Case Details — People Registry" },
      { name: "description", content: "Status timeline, supporting documents and updates for a criminal case." },
      { property: "og:title", content: "Case Details — People Registry" },
      { property: "og:description", content: "Status timeline, supporting documents and updates for a criminal case." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: () => <div className="page-shell text-sm text-destructive">Could not load this case.</div>,
  component: CasePage,
});

function CasePage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const fetchCase = useServerFn(getCase);
  const saveStatus = useServerFn(updateCaseStatus);
  const linkDoc = useServerFn(linkDocumentToCase);
  const { data } = useSuspenseQuery({ queryKey: ["case", id], queryFn: () => fetchCase({ data: { id } }) });
  const { record, person, history, documents, unlinkedDocuments } = data;

  const [form, setForm] = useState({ status: record.status ?? "", status_date: "", sentence: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState("");

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["case", id] });
    await qc.invalidateQueries({ queryKey: ["cases"] });
    await qc.invalidateQueries({ queryKey: ["person", record.person_id] });
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveStatus({ data: { id, ...form } });
      await refresh();
      setForm((f) => ({ ...f, status_date: "", sentence: "", notes: "" }));
      toast.success("Case updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update");
    } finally {
      setBusy(false);
    }
  }

  async function link(fileId: string, recordId: string | null) {
    try {
      await linkDoc({ data: { file_id: fileId, criminal_record_id: recordId } });
      await refresh();
      setPick("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update document");
    }
  }

  const statusOptions = [...new Set([...STATUSES, ...(record.status ? [record.status] : [])])];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="page-shell flex-1">
        <Link to="/cases" className="text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Back to cases
        </Link>
        <div className="mt-4">
          <h1 className="text-2xl font-bold tracking-tight">{record.offense}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {person && (
              <Link to="/people/$id" params={{ id: person.id }} className="font-medium text-foreground hover:underline">
                {person.full_name}
              </Link>
            )}
            {[record.case_number && ` · Case ${record.case_number}`, record.jurisdiction && ` · ${record.jurisdiction}`]
              .filter(Boolean)
              .join("")}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <span className="rounded-md bg-secondary px-2 py-0.5 font-medium text-secondary-foreground">
              {record.status ?? "No status"}
            </span>
            {record.sentence && <span className="text-muted-foreground">Sentence: {record.sentence}</span>}
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <section>
            <h2 className="text-lg font-semibold tracking-tight">Timeline</h2>
            {history.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">No status changes recorded.</p>
            ) : (
              <ol className="relative mt-4 space-y-6 border-l border-border pl-6">
                {history.map((h) => (
                  <li key={h.id} className="relative">
                    <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-card bg-primary" />
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {h.status_date ?? new Date(h.created_at).toLocaleDateString()}
                    </p>
                    <p className="mt-0.5 font-semibold">{h.status ?? "Status not set"}</p>
                    {h.sentence && <p className="text-sm">Sentence: {h.sentence}</p>}
                    {h.notes && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{h.notes}</p>}
                  </li>
                ))}
              </ol>
            )}

            <h2 className="mt-10 text-lg font-semibold tracking-tight">Supporting documents</h2>
            <div className="mt-4 overflow-hidden rounded-xl border border-border bg-card">
              {documents.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">No documents linked to this case.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {documents.map((d) => (
                    <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                      {d.document_type && (
                        <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                          {d.document_type}
                        </span>
                      )}
                      <Link to="/documents/$id" params={{ id: d.id }} className="flex-1 font-medium hover:underline">
                        {d.file_name}
                      </Link>
                      {d.document_date && <span className="text-xs text-muted-foreground">{d.document_date}</span>}
                      <Button variant="outline" onClick={() => link(d.id, null)}>
                        Unlink
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {unlinkedDocuments.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <select aria-label="Document to link" className="field-input max-w-sm" value={pick} onChange={(e) => setPick(e.target.value)}>
                  <option value="">Choose one of this person's documents…</option>
                  {unlinkedDocuments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.document_type ? `${d.document_type} — ` : ""}
                      {d.file_name}
                    </option>
                  ))}
                </select>
                <Button disabled={!pick} onClick={() => link(pick, id)}>
                  Link document
                </Button>
              </div>
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">
                Upload court papers or police reports on the person's page, then link them here.
              </p>
            )}
          </section>

          <aside>
            <form onSubmit={submit} className="space-y-4 rounded-xl border border-border bg-card p-5">
              <h2 className="text-lg font-semibold tracking-tight">Update case</h2>
              <div>
                <label className="field-label" htmlFor="cs-status">Status *</label>
                <select id="cs-status" required className="field-input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="">—</option>
                  {statusOptions.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="cs-date">Date</label>
                <input id="cs-date" type="date" className="field-input" value={form.status_date} onChange={(e) => setForm({ ...form, status_date: e.target.value })} />
              </div>
              <div>
                <label className="field-label" htmlFor="cs-sentence">Sentence</label>
                <input id="cs-sentence" className="field-input" placeholder={record.sentence ?? ""} value={form.sentence} onChange={(e) => setForm({ ...form, sentence: e.target.value })} />
              </div>
              <div>
                <label className="field-label" htmlFor="cs-notes">Notes</label>
                <textarea id="cs-notes" className="field-input min-h-20" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving…" : "Save update"}
              </Button>
            </form>
          </aside>
        </div>
      </main>
    </div>
  );
}
