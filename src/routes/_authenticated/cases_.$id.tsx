import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { getCase, updateCaseStatus, linkDocumentToCase, addCaseNote, reopenCase } from "@/lib/cases.functions";
import { listCourts } from "@/lib/courts.functions";
import { searchCriminalRecords } from "@/lib/record-search";
import { RecordSearchControls } from "@/components/record-search-controls";
import { RecordEditForm } from "@/components/record-edit-form";
import { RecordChangeHistory } from "@/components/record-change-history";
import { VehicleTimeline } from "@/components/vehicle-timeline";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";
import { caseStatusBadgeClass } from "@/lib/utils";

const STATUSES = ["Charged", "Pending", "Under investigation", "In court", "Convicted", "Acquitted", "Dismissed", "Appealed", "Complete"];

export const Route = createFileRoute("/_authenticated/cases_/$id")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["case", params.id],
      queryFn: () => getCase({ data: { id: params.id } }),
    }),
  head: () => ({
    meta: [
      { title: "Case Details — People Registry" },
      { name: "description", content: "Case status and vehicle timelines, linked personal profiles, supporting documents and updates." },
      { property: "og:title", content: "Case Details — People Registry" },
      { property: "og:description", content: "Case status and vehicle timelines, linked personal profiles, supporting documents and updates." },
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
  const saveNote = useServerFn(addCaseNote);
  const reopen = useServerFn(reopenCase);
  const [note, setNote] = useState({ note: "", note_date: "" });
  const [noteBusy, setNoteBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  async function submitNote(e: React.FormEvent) {
    e.preventDefault();
    setNoteBusy(true);
    try {
      await saveNote({ data: { id, ...note } });
      await qc.invalidateQueries({ queryKey: ["record-changes"] });
    await qc.invalidateQueries({ queryKey: ["case", id] });
      setNote({ note: "", note_date: "" });
      toast.success("Note added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add note");
    } finally {
      setNoteBusy(false);
    }
  }
  const { data } = useSuspenseQuery({ queryKey: ["case", id], queryFn: () => fetchCase({ data: { id } }) });
  const { record, person, history, documents, unlinkedDocuments, personRecords } = data;

  const fetchCourts = useServerFn(listCourts);
  const { data: courts } = useSuspenseQuery({ queryKey: ["courts"], queryFn: () => fetchCourts() });
  const courtNames = [...new Set([...courts.map((c) => c.name), ...personRecords.map((r) => r.jurisdiction ?? "")].filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const [recordSearchCourt, setRecordSearchCourt] = useState("");
  const [recordSearchQ, setRecordSearchQ] = useState("");
  const [recordSubmitted, setRecordSubmitted] = useState({ court: "", q: "" });
  const recordSearched = Boolean(recordSubmitted.court || recordSubmitted.q.trim());
  const shownRecords = recordSearched
    ? searchCriminalRecords(personRecords, recordSubmitted.court, recordSubmitted.q)
    : personRecords;

  const [form, setForm] = useState({ status: record.status ?? "", status_date: "", sentence: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [pick, setPick] = useState("");

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["record-changes"] });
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
            <span className={caseStatusBadgeClass(record.status)}>
              {record.status ?? "No status"}
            </span>
            {record.sentence && <span className="text-muted-foreground">Sentence Date (Jail Time): {record.sentence}</span>}
            <Button variant="outline" onClick={() => setEditOpen(true)}>Edit criminal record</Button>
            <Link to="/cases/$id/print" params={{ id }} className="ml-auto font-medium text-primary hover:underline">
              Printable summary
            </Link>
          </div>
          {record.closed_at ? (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm">
              <span className="flex-1">
                <strong>Closed {record.closed_at}</strong>
                {record.closure_reason ? ` — ${record.closure_reason}` : ""}
              </span>
              <Button
                variant="outline"
                onClick={async () => {
                  await reopen({ data: { id } });
                  await refresh();
                  toast.success("Case reopened");
                }}
              >
                Reopen case
              </Button>
            </div>
          ) : (
            <Link
              to="/cases/$id/close"
              params={{ id }}
              className="mt-4 inline-block rounded-lg border border-input bg-card px-3 py-2 text-sm font-medium hover:bg-secondary"
            >
              Close case…
            </Link>
          )}
        </div>

        <div className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold tracking-tight">
              Criminal history
              <span className="ml-2 rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                {personRecords.length} {personRecords.length === 1 ? "record" : "records"}
              </span>
            </h2>
            <Button onClick={() => setAddOpen(true)}>+ Add criminal record</Button>
          </div>
          {personRecords.length > 0 && (
            <RecordSearchControls
              courts={courtNames}
              court={recordSearchCourt}
              onCourtChange={(c) => {
                setRecordSearchCourt(c);
                setRecordSearchQ("");
                setRecordSubmitted({ court: c, q: "" });
              }}
              query={recordSearchQ}
              onQueryChange={setRecordSearchQ}
              onSubmit={() => setRecordSubmitted({ court: recordSearchCourt, q: recordSearchQ })}
            />
          )}
          {recordSearched && (
            <p role="status" className="mt-3 text-sm text-muted-foreground">
              {shownRecords.length > 0
                ? `${shownRecords.length} of ${personRecords.length} record${personRecords.length === 1 ? "" : "s"} shown for “${recordSubmitted.q.trim() || recordSubmitted.court}”.`
                : `No records found for “${recordSubmitted.q.trim() || recordSubmitted.court}”.`}
            </p>
          )}
          <div className="mt-4 overflow-hidden rounded-xl border border-border bg-card">
            {shownRecords.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                {recordSearched ? "No records match this search." : "No criminal records for this person yet."}
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {shownRecords.map((r) => {
                  const isCurrent = r.id === id;
                  const row = (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">
                          {r.offense}
                          {r.status ? <span className={`ml-2 ${caseStatusBadgeClass(r.status)}`}>{r.status}</span> : null}
                          {isCurrent && (
                            <span className="ml-2 rounded-md bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
                              This case
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {[r.offense_date, r.case_number && `Case ${r.case_number}`, r.jurisdiction]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        {r.sentence && <p className="mt-1 text-xs">Sentence Date (Jail Time): {r.sentence}</p>}
                      </div>
                      {!isCurrent && (
                        <span className="font-medium text-primary">Open case →</span>
                      )}
                    </>
                  );
                  return (
                    <li
                      key={r.id}
                      className={`overflow-hidden ${isCurrent ? "border-l-2 border-primary bg-secondary/40" : ""}`}
                    >
                      {isCurrent ? (
                        <div className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">{row}</div>
                      ) : (
                        <Link
                          to="/cases/$id"
                          params={{ id: r.id }}
                          className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-secondary/40"
                        >
                          {row}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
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
                    <span
                      className={`absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-card ${
                        h.entry_type === "closure" ? "bg-destructive" : h.entry_type === "note" ? "bg-muted-foreground" : "bg-primary"
                      }`}
                    />
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {h.status_date ?? new Date(h.created_at).toLocaleDateString()}
                      <span className="ml-2 normal-case">
                        {h.entry_type === "note" ? "· Case note" : h.entry_type === "closure" ? "· Case closed" : "· Status change"}
                      </span>
                    </p>
                    {h.entry_type !== "note" && <p className="mt-0.5 font-semibold">{h.status ?? "Status not set"}</p>}
                    {h.sentence && <p className="text-sm">Sentence Date (Jail Time): {h.sentence}</p>}
                    {h.notes && (
                      <p className={`whitespace-pre-wrap text-sm ${h.entry_type === "note" ? "mt-1 rounded-lg border border-border bg-card p-3 text-foreground" : "text-muted-foreground"}`}>
                        {h.notes}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}

            <VehicleTimeline personId={record.person_id} caseId={id} history={history} />

            <h2 className="mt-10 text-lg font-semibold tracking-tight">Case notes</h2>
            <form onSubmit={submitNote} className="mt-4 space-y-3 rounded-xl border border-border bg-card p-4">
              <label className="field-label" htmlFor="cn-note">New note</label>
              <textarea
                id="cn-note"
                required
                className="field-input min-h-32"
                placeholder="Write detailed notes: hearings, interviews, evidence, next steps…"
                value={note.note}
                onChange={(e) => setNote({ ...note, note: e.target.value })}
              />
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="field-label" htmlFor="cn-date">Note date</label>
                  <input id="cn-date" type="date" className="field-input" value={note.note_date} onChange={(e) => setNote({ ...note, note_date: e.target.value })} />
                </div>
                <Button type="submit" disabled={noteBusy}>{noteBusy ? "Saving…" : "Add note to timeline"}</Button>
              </div>
            </form>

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
                      {d.expiry_date && (
                        <span className={d.expiry_date < new Date().toISOString().slice(0, 10) ? "text-xs font-medium text-destructive" : "text-xs text-muted-foreground"}>
                          {d.expiry_date < new Date().toISOString().slice(0, 10) ? "Expired" : "Valid until"} {d.expiry_date}
                        </span>
                      )}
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
            <RecordChangeHistory caseId={id} />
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
                <label className="field-label" htmlFor="cs-sentence">Sentence Date (Jail Time)</label>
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
        <RecordEditForm personId={record.person_id} record={record} open={editOpen} onClose={() => setEditOpen(false)} />
        <RecordEditForm personId={record.person_id} record={null} open={addOpen} onClose={() => setAddOpen(false)} />
      </main>
    </div>
  );
}
