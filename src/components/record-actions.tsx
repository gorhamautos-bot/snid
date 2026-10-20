import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getPerson, listPeopleOptions, type CriminalRecordRow, type VehicleRow } from "@/lib/people.functions";
import { Button, Modal } from "@/components/ui-bits";
import { RecordEditForm, VehicleEditForm } from "@/components/record-edit-form";
import { useLocation } from "@tanstack/react-router";
import { canEditOfficialDetails } from "@/lib/editing-location";
import { searchPersonOptions, personSearchFields, type PersonSearchField } from "@/lib/person-option-search";

export function AddRecordActions() {
  const { pathname } = useLocation();
  const officialEditable = canEditOfficialDetails(pathname);
  const [kind, setKind] = useState<"case" | "vehicle" | null>(null);
  const [personId, setPersonId] = useState("");
  const [ready, setReady] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [searchField, setSearchField] = useState<PersonSearchField>("all");
  const load = useServerFn(listPeopleOptions);
  const { data: people = [], isFetching, error } = useQuery({ queryKey: ["people-options"], queryFn: () => load(), enabled: kind !== null });
  const matches = searchPersonOptions(people, query, searchField);
  const close = () => { setKind(null); setReady(false); setPersonId(""); setSearchInput(""); setQuery(""); setSearchField("all"); };
  return <>
    <div className="flex flex-wrap gap-2">{officialEditable && <Button onClick={() => setKind("case")}>+ Add criminal record</Button>}<Button variant="outline" onClick={() => setKind("vehicle")}>+ Add vehicle</Button></div>
    <Modal open={kind !== null && !ready} title="Select person" onClose={close}>
      <form className="mb-4 space-y-3" onSubmit={(e) => { e.preventDefault(); setQuery(searchInput.trim()); setPersonId(""); }}>
        <div><label className="field-label" htmlFor="person-search-field">Search by</label><select id="person-search-field" className="field-input" value={searchField} onChange={(e) => { setSearchField(e.target.value as PersonSearchField); setQuery(""); setSearchInput(""); setPersonId(""); }}>{personSearchFields.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
        <div><label className="field-label" htmlFor="person-selector-search">Person search</label><input id="person-selector-search" type={searchField === "date_of_birth" ? "date" : "search"} className="field-input" placeholder="Name, date of birth, ID, license or plate / registration…" value={searchInput} onChange={(e) => { setSearchInput(e.target.value); setPersonId(""); }} /></div>
        <Button type="submit" disabled={!searchInput.trim() || isFetching}>Search</Button>
      </form>
      {error && <p role="alert" className="mb-3 text-sm text-destructive">Could not load people. Close and try again.</p>}
      {isFetching && <p role="status" className="mb-3 text-sm text-muted-foreground">Loading people…</p>}
      {query && !isFetching && <p role="status" className="mb-3 text-sm text-muted-foreground">{matches.length} matching {matches.length === 1 ? "person" : "people"}</p>}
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