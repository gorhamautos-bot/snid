import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui-bits";
import { useRecordPermissions } from "@/hooks/use-record-permissions";
import { deletePersonFile } from "@/lib/people.functions";

export function FileRemovalControls({ personId, fileId, fileName }: { personId: string; fileId: string; fileName: string }) {
  const qc = useQueryClient();
  const remove = useServerFn(deletePersonFile);
  const { canDelete } = useRecordPermissions();
  const [busy, setBusy] = useState(false);

  if (!canDelete) return null;

  async function act() {
    if (!window.confirm(`Delete "${fileName}"? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await remove({ data: { id: fileId } });
      toast.success("File deleted");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["person", personId] }),
        qc.invalidateQueries({ queryKey: ["record-changes", personId] }),
        qc.invalidateQueries({ queryKey: ["case"] }),
        qc.invalidateQueries({ queryKey: ["global-search"] }),
      ]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete file");
    } finally { setBusy(false); }
  }

  return <div className="flex flex-wrap items-center gap-2">
    <Button variant="destructive" disabled={busy} onClick={() => void act()}>Delete</Button>
  </div>;
}
