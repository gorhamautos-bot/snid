import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getDocument, updateDocument } from "@/lib/cases.functions";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";
import { caseStatusSelectClass } from "@/lib/utils";
import { IdentificationExpiry } from "@/components/identification-expiry";
import { identificationExpiryLabel } from "@/lib/identification";
import { DOCUMENT_TYPES } from "@/components/person-form";
import { FileViewer } from "@/components/file-viewer";
import { FileRemovalControls } from "@/components/file-removal-controls";

export const Route = createFileRoute("/_authenticated/documents/$id")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["document", params.id],
      queryFn: () => getDocument({ data: { id: params.id } }),
    }),
  head: () => ({
    meta: [
      { title: "Document — People Registry" },
      { name: "description", content: "Document details, linked person and related case." },
      { property: "og:title", content: "Document — People Registry" },
      { property: "og:description", content: "Document details, linked person and related case." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: () => <div className="page-shell text-sm text-destructive">Could not load this document.</div>,
  component: DocumentPage,
});

function DocumentPage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const fetchDoc = useServerFn(getDocument);
  const save = useServerFn(updateDocument);
  const { data } = useSuspenseQuery({ queryKey: ["document", id], queryFn: () => fetchDoc({ data: { id } }) });
  const { file, person, record, people, cases } = data;
  const [form, setForm] = useState({
    person_id: file.person_id,
    document_type: file.document_type ?? "",
    document_date: file.document_date ?? "",
    expiry_date: file.expiry_date ?? "",
    case_status: file.case_status ?? "",
    criminal_record_id: file.criminal_record_id ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [url, setUrl] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    supabase.storage
      .from("person-files")
      .createSignedUrl(file.file_path, 600)
      .then(({ data: s }) => setUrl(s?.signedUrl ?? null));
  }, [file.file_path]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const personChanged = form.person_id !== file.person_id;
      await save({
        data: {
          id,
          reason,
          person_id: form.person_id,
          document_type: form.document_type,
          document_date: form.document_date,
          expiry_date: form.expiry_date,
          case_status: form.case_status,
          criminal_record_id: personChanged ? null : form.criminal_record_id || null,
        },
      });
      await qc.invalidateQueries({ queryKey: ["document", id] });
      await qc.invalidateQueries({ queryKey: ["person"] });
      await qc.invalidateQueries({ queryKey: ["case"] });
      await qc.invalidateQueries({ queryKey: ["cases"] });
      toast.success("Document changes submitted for approval");
      await qc.invalidateQueries({ queryKey: ["approval-queue"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  const isImage = file.mime_type?.startsWith("image/");

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="page-shell flex-1">
        {person && (
          <Link to="/people/$id" params={{ id: person.id }} className="text-sm font-medium text-muted-foreground hover:text-foreground">
            ← Back to {person.full_name}
          </Link>
        )}
        <h1 className="mt-4 break-all text-2xl font-bold tracking-tight">{file.file_name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Uploaded {new Date(file.created_at).toLocaleDateString()}
          {record && (
            <>
              {" · Case: "}
              <Link to="/cases/$id" params={{ id: record.id }} className="font-medium text-foreground hover:underline">
                {record.offense}
                {record.case_number ? ` (${record.case_number})` : ""}
              </Link>
            </>
          )}
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
          <div className="flex min-h-64 items-center justify-center overflow-hidden rounded-xl border border-border bg-card p-4">
            {url && isImage ? (
              <Button variant="ghost" className="w-full p-0" aria-label={`View ${file.file_name}`} onClick={() => setPreviewOpen(true)}><img src={url} alt={file.file_name} className="max-h-[600px] w-full rounded-lg object-contain" /></Button>
            ) : url && (file.mime_type === "application/pdf" || /\.pdf$/i.test(file.file_name)) ? (
              <iframe src={url} title={file.file_name} className="h-[600px] w-full border-0" />
            ) : url ? (
              <a href={url} target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">
                Open file
              </a>
            ) : (
              <span className="text-sm text-muted-foreground">Loading…</span>
            )}
          </div>
          <form onSubmit={submit} className="space-y-4 rounded-xl border border-border bg-card p-5">
            <h2 className="text-lg font-semibold tracking-tight">Details</h2>
            <div>
              <label className="field-label" htmlFor="doc-person">Linked person</label>
              <select disabled id="doc-person" className="field-input" value={form.person_id} onChange={(e) => setForm({ ...form, person_id: e.target.value, criminal_record_id: "" })}>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>{p.full_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="doc-type">Document type</label>
              <select id="doc-type" className="field-input" value={form.document_type} onChange={(e) => setForm({ ...form, document_type: e.target.value })}>
                <option value="">—</option>
                {DOCUMENT_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="doc-date">Document date</label>
              <input id="doc-date" type="date" className="field-input" value={form.document_date} onChange={(e) => setForm({ ...form, document_date: e.target.value })} />
            </div>
            <div>
              <label className="field-label" htmlFor="doc-expiry">Expiry date</label>
              <input id="doc-expiry" type="date" className={`field-input ${identificationExpiryLabel(form.expiry_date) ? "text-destructive border-destructive" : ""}`} value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} />
              <IdentificationExpiry date={form.expiry_date} />
            </div>
            <div>
              <label className="field-label" htmlFor="doc-status">Case</label>
              <select
                id="doc-status"
                className={`field-input ${caseStatusSelectClass(form.case_status)}`}
                value={form.case_status}
                onChange={(e) => setForm({ ...form, case_status: e.target.value })}
              >
                <option value="">—</option>
                <option value="PENDING">PENDING</option>
                <option value="OPEN">OPEN</option>
                <option value="CLOSED">CLOSED</option>
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="doc-case">Linked case</label>
              <select
                id="doc-case"
                className="field-input"
                disabled={form.person_id !== file.person_id}
                value={form.criminal_record_id}
                onChange={(e) => setForm({ ...form, criminal_record_id: e.target.value })}
              >
                <option value="">None</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.offense}
                    {c.case_number ? ` (${c.case_number})` : ""}
                  </option>
                ))}
              </select>
              {form.person_id !== file.person_id && (
                <p className="mt-1 text-xs text-muted-foreground">Save first, then pick a case for the new person.</p>
              )}
            </div>
            <label className="field-label" htmlFor="doc-change-reason">Reason for changes *</label>
            <textarea id="doc-change-reason" className="field-input min-h-24" required maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
            <Button type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit for approval"}</Button>
          </form>
        </div>
        <div className="mt-6"><FileRemovalControls personId={file.person_id} fileId={file.id} fileName={file.file_name} /></div>
        {previewOpen && <FileViewer path={file.file_path} name={file.file_name} mimeType={file.mime_type} onClose={() => setPreviewOpen(false)} />}
      </main>
    </div>
  );
}
