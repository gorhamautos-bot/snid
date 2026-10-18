import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { addCourt, updateCourt, type Court } from "@/lib/courts.functions";
import { Button, Modal } from "@/components/ui-bits";

export function CourtEditForm({ open, court, onClose }: { open: boolean; court?: Court | undefined; onClose: () => void }) {
  const [values, setValues] = useState({ name: "", jurisdiction: "", case_prefix: "" });
  const [busy, setBusy] = useState(false);
  const add = useServerFn(addCourt); const update = useServerFn(updateCourt); const qc = useQueryClient();
  useEffect(() => { if (open) setValues({ name: court?.name ?? "", jurisdiction: court?.jurisdiction ?? "", case_prefix: court?.case_prefix ?? "" }); }, [open, court]);
  return <Modal open={open} title={court ? "Edit court" : "Add court"} onClose={onClose}><form className="space-y-4" onSubmit={async (e) => {
    e.preventDefault(); setBusy(true);
    try { if (court) await update({ data: { id: court.id, ...values } }); else await add({ data: values }); await Promise.all([qc.invalidateQueries({ queryKey: ["courts"] }), qc.invalidateQueries({ queryKey: ["court-dashboard"] })]); toast.success("Court saved"); onClose(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Could not save court"); } finally { setBusy(false); }
  }}>{([["name", "Court Names"], ["jurisdiction", "Jurisdiction"], ["case_prefix", "Court prefix"]] as const).map(([key, label]) => <div key={key}><label className="field-label" htmlFor={`court-${key}`}>{label}</label><input id={`court-${key}`} className="field-input" required value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} /></div>)}<div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy} type="submit">{busy ? "Saving…" : "Save court"}</Button></div></form></Modal>;
}