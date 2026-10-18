import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Modal } from "@/components/ui-bits";
import { useRecordPermissions } from "@/hooks/use-record-permissions";
import { listFileRemovalRequests, requestFileRemoval, reviewFileRemoval } from "@/lib/file-approvals.functions";

export function FileRemovalControls({ personId, fileId, fileName }: { personId: string; fileId: string; fileName: string }) {
  const qc = useQueryClient();
  const list = useServerFn(listFileRemovalRequests);
  const request = useServerFn(requestFileRemoval);
  const review = useServerFn(reviewFileRemoval);
  const { canDelete } = useRecordPermissions();
  const [busy, setBusy] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { data = [], isPending, isError } = useQuery({ queryKey: ["file-removal-requests", personId], queryFn: () => list({ data: { personId } }) });
  const pending = data.find((r) => r.file_id === fileId && r.status === "pending");

  async function act(approve?: boolean) {
    if (approve === true && !window.confirm(`Approve deletion of "${fileName}"?`)) return;
    setBusy(true);
    try {
      if (pending && approve !== undefined) {
        const result = await review({ data: { requestId: pending.id, approve } });
        toast.success(approve ? "Deletion approved" : "Deletion request rejected");
        if (!result.storageRemoved) toast.warning("Record removed; stored file cleanup could not finish.");
      } else {
        await request({ data: { fileId, reason } });
        setRequestOpen(false); setReason("");
        toast.success("Removal requested — awaiting admin or manager approval");
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["file-removal-requests", personId] }),
        qc.invalidateQueries({ queryKey: ["person", personId] }),
        qc.invalidateQueries({ queryKey: ["record-changes", personId] }),
        qc.invalidateQueries({ queryKey: ["case"] }),
        qc.invalidateQueries({ queryKey: ["global-search"] }),
        qc.invalidateQueries({ queryKey: ["approval-queue"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not process request");
    } finally { setBusy(false); }
  }

  return <div className="flex flex-wrap items-center gap-2">
    {pending ? <>
      <span className="text-xs font-medium text-muted-foreground" title={pending.reason}>Removal awaiting approval · {pending.reason}</span>
      {canDelete && <>
        <Button variant="destructive" disabled={busy} onClick={() => act(true)}>Approve removal</Button>
        <Button variant="outline" disabled={busy} onClick={() => act(false)}>Reject</Button>
      </>}
    </> : <Button variant="outline" disabled={busy || isPending || isError} onClick={() => setRequestOpen(true)}>Request removal</Button>}
    <Modal open={requestOpen} title="Request file removal" onClose={() => setRequestOpen(false)}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void act(); }}>
        <p className="break-all text-sm">{fileName}</p>
        <label className="field-label" htmlFor={`removal-reason-${fileId}`}>Reason for removal *</label>
        <textarea id={`removal-reason-${fileId}`} className="field-input min-h-24" required maxLength={2000} value={reason} onChange={(e) => setReason(e.target.value)} />
        <Button type="submit" disabled={busy || !reason.trim()}>Send request</Button>
      </form>
    </Modal>
  </div>;
}