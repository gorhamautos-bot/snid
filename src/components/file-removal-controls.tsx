import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui-bits";
import { useRecordPermissions } from "@/hooks/use-record-permissions";
import { listFileRemovalRequests, requestFileRemoval, reviewFileRemoval } from "@/lib/file-approvals.functions";

export function FileRemovalControls({ personId, fileId, fileName }: { personId: string; fileId: string; fileName: string }) {
  const qc = useQueryClient();
  const list = useServerFn(listFileRemovalRequests);
  const request = useServerFn(requestFileRemoval);
  const review = useServerFn(reviewFileRemoval);
  const { canDelete } = useRecordPermissions();
  const [busy, setBusy] = useState(false);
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
        await request({ data: { fileId } });
        toast.success("Removal requested — awaiting admin or manager approval");
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["file-removal-requests", personId] }),
        qc.invalidateQueries({ queryKey: ["person", personId] }),
        qc.invalidateQueries({ queryKey: ["record-changes", personId] }),
        qc.invalidateQueries({ queryKey: ["case"] }),
        qc.invalidateQueries({ queryKey: ["global-search"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not process request");
    } finally { setBusy(false); }
  }

  return <div className="flex flex-wrap items-center gap-2">
    {pending ? <>
      <span className="text-xs font-medium text-muted-foreground">Removal awaiting approval</span>
      {canDelete && <>
        <Button variant="destructive" disabled={busy} onClick={() => act(true)}>Approve removal</Button>
        <Button variant="outline" disabled={busy} onClick={() => act(false)}>Reject</Button>
      </>}
    </> : <Button variant="outline" disabled={busy || isPending || isError} onClick={() => act()}>Request removal</Button>}
  </div>;
}