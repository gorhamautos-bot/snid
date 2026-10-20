import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getPerson, listPeopleOptions, type CriminalRecordRow, type VehicleRow } from "@/lib/people.functions";
import { Button, Modal } from "@/components/ui-bits";
import { RecordEditForm, VehicleEditForm } from "@/components/record-edit-form";
import { useLocation } from "@tanstack/react-router";
import { canEditOfficialDetails } from "@/lib/editing-location";

export function AddRecordActions() {
  const { pathname } = useLocation();
  const officialEditable = canEditOfficialDetails(pathname);
  const [kind, setKind] = useState<"case" | "vehicle" | null>(null);
  const [personId, setPersonId] = useState("");
  const [ready, setReady] = useState(false);
  const load = useServerFn(listPeopleOptions);
  const { data: people = [] } = useQuery({ queryKey: ["people-options"], queryFn: () => load(), enabled: kind !== null });
  const close = () => { setKind(null); setReady(false); setPersonId(""); };
  return <>
    <div className="flex flex-wrap gap-2">{officialEditable && <Button onClick={() => setKind("case")}>+ Add criminal record</Button>}<Button variant="outline" onClick={() => setKind("vehicle")}>+ Add vehicle</Button></div>
    <Modal open={kind !== null && !ready} title="Select person" onClose={close}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (personId) setReady(true); }}>
        <label className="field-label" htmlFor="new-record-person">Person</label>
        <select id="new-record-person" className="field-input" required value={personId} onChange={(e) => setPersonId(e.target.value)}><option value="">Select person</option>{people.map((p) => <option key={p.id} value={p.id}>{p.full_name}{p.date_of_birth ? ` · ${p.date_of_birth}` : ""}</option>)}</select>
        <Button type="submit" disabled={!personId}>Continue</Button>
      </form>
    </Modal>
    {ready && kind === "case" && <RecordEditForm personId={personId} open onClose={close} />}
    {ready && kind === "vehicle" && <VehicleEditForm personId={personId} open onClose={close} />}
  </>;
}

export function SavedRecordEditButton({ personId, recordId, kind }: { personId: string; recordId: string; kind: "case" | "vehicle" }) {
  const { pathname } = useLocation();
  const load = useServerFn(getPerson);
  const [record, setRecord] = useState<CriminalRecordRow | null>(null);
  const [vehicle, setVehicle] = useState<VehicleRow | null>(null);
  const [busy, setBusy] = useState(false);
  async function edit() {
    setBusy(true);
    try {
      const data = await load({ data: { id: personId } });
      if (kind === "case") { const row = data.records.find((r) => r.id === recordId); if (!row) throw new Error("Record not found"); setRecord(row); }
      else { const row = data.vehicles.find((v) => v.id === recordId); if (!row) throw new Error("Vehicle not found"); setVehicle(row); }
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not open record"); }
    finally { setBusy(false); }
  }
  if (kind === "case" && !canEditOfficialDetails(pathname)) return null;
  return <><Button variant="outline" disabled={busy} onClick={edit}>Edit</Button>{record && <RecordEditForm personId={personId} record={record} open onClose={() => setRecord(null)} />}{vehicle && <VehicleEditForm personId={personId} vehicle={vehicle} open onClose={() => setVehicle(null)} />}</>;
}