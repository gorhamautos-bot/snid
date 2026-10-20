import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getPerson, listPeopleOptions, type CriminalRecordRow, type VehicleRow } from "@/lib/people.functions";
import { Button, Modal } from "@/components/ui-bits";
import { RecordEditForm, VehicleEditForm } from "@/components/record-edit-form";
import { useLocation } from "@tanstack/react-router";
import { canEditOfficialDetails } from "@/lib/editing-location";
import { completePersonLookup, findPersonByFullDetails, emptyPersonLookup, type PersonLookup } from "@/lib/person-option-search";

export function AddRecordActions() {
  const { pathname } = useLocation();
  const officialEditable = canEditOfficialDetails(pathname);
  const [kind, setKind] = useState<"case" | "vehicle" | null>(null);
  const [personId, setPersonId] = useState("");
  const [ready, setReady] = useState(false);
  const [details, setDetails] = useState(emptyPersonLookup);
  const [submitted, setSubmitted] = useState<PersonLookup | null>(null);
  const load = useServerFn(listPeopleOptions);
  const { data: people = [], isFetching, error } = useQuery({ queryKey: ["people-options"], queryFn: () => load(), enabled: kind !== null });
  const matches = submitted ? findPersonByFullDetails(people, submitted) : [];
  const change = (key: keyof PersonLookup, value: string) => { setDetails((current) => ({ ...current, [key]: value })); setSubmitted(null); setPersonId(""); };
  const close = () => { setKind(null); setReady(false); setPersonId(""); setDetails(emptyPersonLookup); setSubmitted(null); };
  return <>
    <div className="flex flex-wrap gap-2">{officialEditable && <Button onClick={() => setKind("case")}>+ Add criminal record</Button>}<Button variant="outline" onClick={() => setKind("vehicle")}>+ Add vehicle</Button></div>
    <Modal open={kind !== null && !ready} title="Select person" onClose={close}>
      <form className="mb-4 space-y-3" onSubmit={(e) => { e.preventDefault(); if (completePersonLookup(details)) setSubmitted({ ...details }); setPersonId(""); }}>
        <div className="grid gap-3 sm:grid-cols-2">{([["first_name", "First name"], ["middle_name", "Middle name (if saved)"], ["last_name", "Last name"], ["date_of_birth", "Date of birth"]] as const).map(([key, label]) => <div key={key}><label className="field-label" htmlFor={`person-find-${key}`}>{label}</label><input id={`person-find-${key}`} className="field-input" type={key === "date_of_birth" ? "date" : "text"} required={key !== "middle_name"} value={details[key]} onChange={(e) => change(key, e.target.value)} /></div>)}</div>
        <div><label className="field-label" htmlFor="person-find-type">Identification type</label><select id="person-find-type" className="field-input" value={details.identifier_type} onChange={(e) => { change("identifier_type", e.target.value); change("identifier", ""); }}><option value="national_id">ID Number (NIRA)</option><option value="driver_license_number">Driver License Number</option><option value="plate_number">Plate number</option><option value="registration_number">Registration number</option></select></div>
        <div><label className="field-label" htmlFor="person-find-identifier">{details.identifier_type === "national_id" ? "ID Number (NIRA)" : details.identifier_type === "driver_license_number" ? "Driver License Number" : details.identifier_type === "plate_number" ? "Plate number" : "Registration number"}</label><input id="person-find-identifier" required className="field-input" value={details.identifier} onChange={(e) => change("identifier", e.target.value)} /></div>
        <Button type="submit" disabled={!completePersonLookup(details) || isFetching}>Search</Button>
      </form>
      {error && <p role="alert" className="mb-3 text-sm text-destructive">Could not load people. Close and try again.</p>}
      {isFetching && <p role="status" className="mb-3 text-sm text-muted-foreground">Loading people…</p>}
      {submitted && !isFetching && <p role="status" className="mb-3 text-sm text-muted-foreground">{matches.length} matching {matches.length === 1 ? "person" : "people"}</p>}
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (personId) setReady(true); }}>
        <div className="max-h-64 space-y-2 overflow-y-auto">{matches.map((p) => <label key={p.id} className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-3"><input type="radio" name="selected-person" value={p.id} checked={personId === p.id} onChange={() => setPersonId(p.id)} className="mt-1" /><span className="min-w-0"><span className="block break-words font-semibold">{p.full_name}</span><span className="block text-xs text-muted-foreground">{p.date_of_birth || "Date of birth not set"}</span></span></label>)}</div>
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