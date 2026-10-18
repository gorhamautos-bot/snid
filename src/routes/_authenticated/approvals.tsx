import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Check, X, Clock, History, ChevronLeft, ChevronRight, FileText, UserRound } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/app-header";
import { Button, Modal } from "@/components/ui-bits";
import { FileViewer } from "@/components/file-viewer";
import { listApprovalQueue, reviewProfileChange } from "@/lib/approval-queue.functions";
import { reviewFileRemoval } from "@/lib/file-approvals.functions";
import { useRecordPermissions } from "@/hooks/use-record-permissions";
import { changedFields } from "@/lib/record-history";

export const Route = createFileRoute("/_authenticated/approvals")({
  loader: ({ context }) => context.queryClient.ensureQueryData({ queryKey: ["approval-queue", "pending", 0], queryFn: () => listApprovalQueue({ data: { tab: "pending", page: 0 } }) }),
  head: () => ({ meta: [
    { title: "Approvals — SNID Registry" }, { name: "description", content: "Admin and manager review queue for profile changes and document removals." },
    { property: "og:title", content: "Approvals — SNID Registry" }, { property: "og:description", content: "Review pending changes and retained approval decisions." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  errorComponent: () => <><AppHeader /><main className="page-shell"><h1 className="text-2xl font-bold">Approvals</h1><p className="mt-4 text-destructive">Admin or manager access is required to review requests.</p></main></>,
  component: ApprovalPage,
});

function ApprovalPage() {
  const [tab, setTab] = useState<"pending" | "log">("pending");
  const [page, setPage] = useState(0);
  const list = useServerFn(listApprovalQueue);
  const profileReview = useServerFn(reviewProfileChange);
  const fileReview = useServerFn(reviewFileRemoval);
  const qc = useQueryClient();
  const { canDelete } = useRecordPermissions();
  const { data } = useSuspenseQuery({ queryKey: ["approval-queue", tab, page], queryFn: () => list({ data: { tab, page } }) });
  const [decision, setDecision] = useState<{ id: string; kind: "profile" | "file"; approve: boolean } | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<{ path: string; name: string } | null>(null);
  async function decide() {
    if (!decision) return;
    setBusy(true);
    try {
      const input = { requestId: decision.id, approve: decision.approve, note };
      if (decision.kind === "profile") await profileReview({ data: input });
      else {
        const result = await fileReview({ data: input });
        if (!result.storageRemoved) toast.warning("Removal approved; stored file cleanup could not finish.");
      }
      toast.success(decision.approve ? "Request approved" : "Request declined");
      setDecision(null); setNote("");
      await Promise.all(["approval-queue", "person", "people", "document", "file-removal-requests", "record-changes", "global-search"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not review request"); }
    finally { setBusy(false); }
  }
  const actions = (id: string, kind: "profile" | "file") => canDelete && tab === "pending" && <div className="flex gap-2">
    <Button onClick={() => { setDecision({ id, kind, approve: true }); setNote(""); }}><Check size={16} />Approve</Button>
    <Button variant="outline" onClick={() => { setDecision({ id, kind, approve: false }); setNote(""); }}><X size={16} />Decline</Button>
  </div>;
  const date = (v: string | null) => v ? new Date(v).toLocaleString() : "—";
  return <div className="min-h-screen bg-background"><AppHeader /><main className="page-shell">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase text-muted-foreground">Administration</p><h1 className="mt-1 text-3xl font-bold">Approvals</h1></div>
      <div className="flex gap-1 border-b border-border" role="tablist" aria-label="Request views">
        <Button role="tab" aria-selected={tab === "pending"} variant={tab === "pending" ? "secondary" : "ghost"} onClick={() => { setTab("pending"); setPage(0); }}><Clock size={16} />Review queue</Button>
        <Button role="tab" aria-selected={tab === "log"} variant={tab === "log" ? "secondary" : "ghost"} onClick={() => { setTab("log"); setPage(0); }}><History size={16} />Decision log</Button>
      </div>
    </div>
    <div className="mt-8 grid gap-10 lg:grid-cols-2">
      <section className="min-w-0"><h2 className="mb-3 flex items-center gap-2 border-b border-border pb-3 text-lg font-semibold"><UserRound size={18} />Profile & document edits</h2>
        {!data.profiles.length && <p className="py-8 text-sm text-muted-foreground">{tab === "pending" ? "No pending edits." : "No edit decisions."}</p>}
        <div className="space-y-4">{data.profiles.map((r) => <article key={r.id} className="space-y-3 rounded-md border border-border bg-card p-4">
          <div className="flex flex-wrap justify-between gap-2"><Link to="/people/$id" params={{ id: r.person_id }} className="font-semibold text-primary hover:underline">{r.person_name}</Link><span className={r.status === "rejected" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{r.status === "rejected" ? "Declined" : r.status === "approved" ? "Approved" : "Pending"}</span></div>
          <p className="text-xs text-muted-foreground">{r.target_table === "people" ? "Profile change" : "Document details"} · {r.requester_name} · {date(r.requested_at)}</p>
          <div><h3 className="text-xs font-semibold uppercase text-muted-foreground">Reason</h3><p className="whitespace-pre-wrap break-words text-sm">{r.reason}</p></div>
          <dl className="divide-y divide-border">{changedFields(r.before_values, r.proposed_values).map((f) => <div key={f.field} className="py-2 text-sm"><dt className="font-medium">{f.field.replace(/_/g, " ")}</dt><dd className="mt-1 flex flex-wrap gap-2 break-all"><span className="text-muted-foreground">{typeof f.before === "object" ? JSON.stringify(f.before) : String(f.before ?? "—")}</span><span>→</span><span>{typeof f.after === "object" ? JSON.stringify(f.after) : String(f.after ?? "—")}</span></dd></div>)}</dl>
          {typeof r.proposed_values === "object" && r.proposed_values && !Array.isArray(r.proposed_values) && typeof r.proposed_values["photo_path"] === "string" && <Button variant="outline" onClick={() => setViewing({ path: String(r.proposed_values && typeof r.proposed_values === "object" && !Array.isArray(r.proposed_values) ? r.proposed_values["photo_path"] : ""), name: "Proposed profile photo" })}>View proposed photo</Button>}
          {tab === "log" && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{r.reviewer_name} · {date(r.reviewed_at)}{r.review_note ? `\n${r.review_note}` : ""}</p>}
          {actions(r.id, "profile")}
        </article>)}</div>
      </section>
      <section className="min-w-0"><h2 className="mb-3 flex items-center gap-2 border-b border-border pb-3 text-lg font-semibold"><FileText size={18} />Document & image removals</h2>
        {!data.files.length && <p className="py-8 text-sm text-muted-foreground">{tab === "pending" ? "No pending removals." : "No removal decisions."}</p>}
        <div className="space-y-4">{data.files.map((r) => <article key={r.id} className="space-y-3 rounded-md border border-border bg-card p-4">
          <div className="flex flex-wrap justify-between gap-2"><Link to="/people/$id" params={{ id: r.person_id }} className="font-semibold text-primary hover:underline">{r.person_name}</Link><span className={r.status === "rejected" ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>{r.status === "rejected" ? "Declined" : r.status === "approved" ? "Approved" : "Pending"}</span></div>
          <p className="break-all text-sm font-medium">{r.file_name}</p><p className="text-xs text-muted-foreground">{r.requester_name ?? "Legacy requester"} · {date(r.requested_at)}</p>
          <div><h3 className="text-xs font-semibold uppercase text-muted-foreground">Reason</h3><p className="whitespace-pre-wrap break-words text-sm">{r.reason}</p></div>
          {r.status !== "approved" && <Button variant="outline" onClick={() => setViewing({ path: r.file_path, name: r.file_name })}>View file</Button>}
          {tab === "log" && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{r.reviewer_name ?? "Legacy reviewer"} · {date(r.reviewed_at)}{r.review_note ? `\n${r.review_note}` : ""}</p>}
          {actions(r.id, "file")}
        </article>)}</div>
      </section>
    </div>
    <div className="mt-8 flex items-center justify-end gap-3"><Button variant="outline" aria-label="Previous page" disabled={!page} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /></Button><span className="text-sm">Page {page + 1}</span><Button variant="outline" aria-label="Next page" disabled={(page + 1) * 25 >= data.total} onClick={() => setPage(page + 1)}><ChevronRight size={16} /></Button></div>
    <Modal open={Boolean(decision)} title={decision?.approve ? "Approve request" : "Decline request"} onClose={() => { if (!busy) setDecision(null); }}><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void decide(); }}><label className="field-label" htmlFor="review-note">Review message (optional)</label><textarea id="review-note" className="field-input min-h-24" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} /><Button disabled={busy} type="submit">{busy ? "Processing…" : "Confirm decision"}</Button></form></Modal>
    {viewing && <FileViewer path={viewing.path} name={viewing.name} onClose={() => setViewing(null)} />}
  </main></div>;
}