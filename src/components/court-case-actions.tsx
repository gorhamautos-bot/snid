import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getCase, updateCaseStatus, addCaseNote, closeCase, reopenCase, CLOSURE_REASONS } from "@/lib/cases.functions";
import { deleteCriminalRecord } from "@/lib/people.functions";
import { useRecordPermissions } from "@/hooks/use-record-permissions";
import { Button, Modal } from "@/components/ui-bits";
import { personRefreshKeys } from "@/lib/editing-location";

export function CourtCaseActions({ caseId }: { caseId: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const load = useServerFn(getCase);
  const update = useServerFn(updateCaseStatus);
  const note = useServerFn(addCaseNote);
  const close = useServerFn(closeCase);
  const reopen = useServerFn(reopenCase);
  const remove = useServerFn(deleteCriminalRecord);
  const { canDelete } = useRecordPermissions();
  const qc = useQueryClient();
  const { data, error } = useQuery({ queryKey: ["case", caseId], queryFn: () => load({ data: { id: caseId } }), enabled: open });
  async function apply(action: "status" | "note" | "close" | "reopen" | "delete") {
    if (!data) return;
    if (action === "delete" && !window.confirm("Remove this criminal record? Change history will be retained.")) return;
    setBusy(true);
    try {
      if (action === "status") await update({ data: { id: caseId, status: status || data.record.status || "PENDING", status_date: date, notes } });
      if (action === "note") await note({ data: { id: caseId, note: notes, note_date: date } });
      if (action === "close") await close({ data: { id: caseId, reason, closed_at: date, notes } });
      if (action === "reopen") await reopen({ data: { id: caseId } });
      if (action === "delete") await remove({ data: { id: caseId } });
      await Promise.all(personRefreshKeys.map((key) => qc.invalidateQueries({ queryKey: [key] })));
      toast.success("Case changes saved"); setOpen(false); setNotes("");
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not save case"); }
    finally { setBusy(false); }
  }
  const statuses = [...new Set(["PENDING", "OPEN", "Under investigation", "CLOSED", ...(data?.record.status ? [data.record.status] : [])])];
  return <>
    <Button variant="outline" onClick={() => setOpen(true)}>Case status / notes</Button>
    <Modal open={open} title="Case status and notes" onClose={() => setOpen(false)}>
      {!data && <p role="status">{error ? "Could not load case." : "Loading…"}</p>}
      {data && <div className="space-y-4">
        <p className="font-semibold">{data.record.case_number} · {data.record.offense}</p>
        <div><label className="field-label" htmlFor="court-status">Case status</label><select id="court-status" className="field-input" value={status || data.record.status || "PENDING"} onChange={(e) => setStatus(e.target.value)}>{statuses.map((s) => <option key={s}>{s}</option>)}</select></div>
        <div><label className="field-label" htmlFor="court-date">Date</label><input id="court-date" type="date" className="field-input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div><label className="field-label" htmlFor="court-note">Notes</label><textarea id="court-note" className="field-input min-h-24" value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => apply("status")}>Save status</Button><Button variant="outline" disabled={busy || !notes.trim()} onClick={() => apply("note")}>Add note</Button></div>
        {data.record.closed_at ? <Button disabled={busy} variant="outline" onClick={() => apply("reopen")}>Reopen case</Button> : <>
          <div><label className="field-label" htmlFor="court-close-reason">Closure reason</label><select id="court-close-reason" className="field-input" value={reason} onChange={(e) => setReason(e.target.value)}><option value="">Select reason</option>{CLOSURE_REASONS.map((r) => <option key={r}>{r}</option>)}</select></div>
          <Button disabled={busy || !date || !reason} variant="outline" onClick={() => apply("close")}>Close case</Button>
        </>}
        {canDelete && <Button disabled={busy} variant="destructive" onClick={() => apply("delete")}>Remove criminal record</Button>}
      </div>}
    </Modal>
  </>;
}