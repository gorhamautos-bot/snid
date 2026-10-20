import { useEffect, useState } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { addCriminalRecord, updateCriminalRecord, addVehicle, updateVehicle, type CriminalRecordRow, type VehicleRow } from "@/lib/people.functions";
import { listCourts } from "@/lib/courts.functions";
import { BANADIR_CITIES } from "@/lib/court-search";
import { Button, Modal } from "@/components/ui-bits";
import { caseStatusSelectClass } from "@/lib/utils";
import { plateExpiryFromRenewal } from "@/lib/vehicle-input";
import { useLocation } from "@tanstack/react-router";
import { canEditOfficialDetails, personRefreshKeys } from "@/lib/editing-location";

const emptyRecord = { offense: "", offense_date: "", case_number: "", jurisdiction: "", status: "PENDING", sentence: "", notes: "" };
const recordFields = [
  ["offense", "Offense", "text"], ["offense_date", "Offense date", "date"], ["case_number", "Case number", "text"], ["sentence", "Sentence Date (Jail Time)", "text"],
] as const;

export function RecordEditForm({ personId, record, open, onClose, defaultJurisdiction }: { personId: string; record?: CriminalRecordRow | null; open: boolean; onClose: () => void; defaultJurisdiction?: string }) {
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const add = useServerFn(addCriminalRecord);
  const update = useServerFn(updateCriminalRecord);
  const loadCourts = useServerFn(listCourts);
  const { data: savedCourts = [] } = useQuery({ queryKey: ["courts"], queryFn: () => loadCourts(), enabled: open });
  const [values, setValues] = useState(emptyRecord);
  const [busy, setBusy] = useState(false);
  const [customCourt, setCustomCourt] = useState(false);
  const courtOptions = [...new Set([...savedCourts.map((c) => c.name), ...BANADIR_CITIES])].sort((a, b) => a.localeCompare(b));
  useEffect(() => {
    if (!open) { setCustomCourt(false); return; }
    setValues(record ? { offense: record.offense, offense_date: record.offense_date ?? "", case_number: record.case_number ?? "", jurisdiction: record.jurisdiction ?? "", status: record.status ?? "", sentence: record.sentence ?? "", notes: record.notes ?? "" } : { ...emptyRecord, jurisdiction: defaultJurisdiction ?? "" });
  }, [open, record, defaultJurisdiction]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      if (record) await update({ data: { id: record.id, ...values } });
      else await add({ data: { person_id: personId, ...values } });
      await Promise.all([qc.invalidateQueries({ queryKey: ["person", personId] }), qc.invalidateQueries({ queryKey: ["case"] }), qc.invalidateQueries({ queryKey: ["cases"] }), qc.invalidateQueries({ queryKey: ["court-dashboard"] }), qc.invalidateQueries({ queryKey: ["record-changes"] })]);
      await qc.invalidateQueries({ queryKey: ["global-search"] });
      toast.success(record ? "Record updated" : "Record added"); onClose();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not save record"); }
    finally { setBusy(false); }
  }
  const statuses = [...new Set(["PENDING", "OPEN", "CLOSED", ...(values.status ? [values.status] : [])])];
  if (!canEditOfficialDetails(pathname)) return null;
  return <Modal open={open} title={record ? "Edit criminal record" : "Add criminal record"} onClose={onClose}>
    <form onSubmit={submit} className="space-y-4">
      {recordFields.slice(0, 3).map(([key, label, type]) => <div key={key}><label className="field-label" htmlFor={`record-${key}`}>{label}</label><input id={`record-${key}`} className="field-input" type={type} required={key === "offense"} readOnly={key === "case_number"} placeholder={key === "case_number" ? "Assigned on save · YYYY-MM-####" : undefined} value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} /></div>)}
      <div>
        <label className="field-label" htmlFor="record-jurisdiction">Court name</label>
        {!customCourt && !(values.jurisdiction && !courtOptions.includes(values.jurisdiction)) ? (
          <select id="record-jurisdiction" className="field-input" value={values.jurisdiction} onChange={(e) => { const v = e.target.value; if (v === "__other__") { setCustomCourt(true); setValues({ ...values, jurisdiction: "" }); } else setValues({ ...values, jurisdiction: v }); }}>
            <option value="">— Choose court —</option>
            {courtOptions.map((name) => <option key={name} value={name}>{name}</option>)}
            <option value="__other__">Other court (type it)</option>
          </select>
        ) : (
          <>
            <input id="record-jurisdiction" className="field-input" type="text" placeholder="Court name" value={values.jurisdiction} onChange={(e) => setValues({ ...values, jurisdiction: e.target.value })} />
            {courtOptions.length > 0 && <button type="button" className="mt-1 text-xs text-muted-foreground underline" onClick={() => { setCustomCourt(false); setValues({ ...values, jurisdiction: "" }); }}>Choose from the court list instead</button>}
          </>
        )}
      </div>
      {recordFields.slice(3).map(([key, label, type]) => <div key={key}><label className="field-label" htmlFor={`record-${key}`}>{label}</label><input id={`record-${key}`} className="field-input" type={type} required={key === "offense"} readOnly={key === "case_number"} placeholder={key === "case_number" ? "Assigned on save · YYYY-MM-####" : undefined} value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} /></div>)}
      <div><label className="field-label" htmlFor="record-status">Case status</label><select id="record-status" className={caseStatusSelectClass(values.status)} value={values.status} onChange={(e) => setValues({ ...values, status: e.target.value })}><option value="">—</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select></div>
      <div><label className="field-label" htmlFor="record-notes">Notes</label><textarea id="record-notes" className="field-input min-h-20" value={values.notes} onChange={(e) => setValues({ ...values, notes: e.target.value })} /></div>
      <div className="flex justify-end gap-2"><Button variant="outline" type="button" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : record ? "Save changes" : "Add record"}</Button></div>
    </form>
  </Modal>;
}

const emptyVehicle = { make: "", model: "", year: "", color: "", plate_number: "", plate_renew_date: "", plate_expiry_date: "", jurisdiction: "", case_number: "" };
const vehicleFields = [["make", "Make"], ["model", "Model"], ["year", "Year"], ["color", "Color"], ["plate_number", "Plate number"], ["plate_renew_date", "Plate Renew Date:"], ["plate_expiry_date", "Expiring Date:"], ["jurisdiction", "Court Names"], ["case_number", "Case number"]] as const;
export function VehicleEditForm({ personId, vehicle, open, onClose }: { personId: string; vehicle?: VehicleRow | null; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const add = useServerFn(addVehicle);
  const update = useServerFn(updateVehicle);
  const [values, setValues] = useState(emptyVehicle);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setValues(vehicle ? { make: vehicle.make ?? "", model: vehicle.model ?? "", year: vehicle.year ?? "", color: vehicle.color ?? "", plate_number: vehicle.plate_number ?? "", plate_renew_date: vehicle.plate_renew_date ?? "", plate_expiry_date: vehicle.plate_expiry_date ?? "", jurisdiction: vehicle.jurisdiction ?? "", case_number: vehicle.case_number ?? "" } : emptyVehicle); }, [open, vehicle]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      if (vehicle) await update({ data: { id: vehicle.id, ...values } });
      else await add({ data: { person_id: personId, ...values } });
      await Promise.all(personRefreshKeys.map((key) => qc.invalidateQueries({ queryKey: [key] })));
      await qc.invalidateQueries({ queryKey: ["global-search"] });
      toast.success(vehicle ? "Vehicle updated" : "Vehicle added"); onClose();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not save vehicle"); }
    finally { setBusy(false); }
  }
  return <Modal open={open} title={vehicle ? "Edit vehicle information" : "Add vehicle"} onClose={onClose}><form onSubmit={submit} className="space-y-4">
    {vehicleFields.map(([key, label]) => <div key={key}><label className="field-label" htmlFor={`vehicle-${key}`}>{label}</label><input id={`vehicle-${key}`} type={key === "plate_renew_date" || key === "plate_expiry_date" ? "date" : "text"} className="field-input" readOnly={key === "plate_expiry_date"} value={key === "plate_expiry_date" && values.plate_renew_date ? plateExpiryFromRenewal(values.plate_renew_date) ?? "" : values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value, ...(key === "plate_renew_date" ? { plate_expiry_date: plateExpiryFromRenewal(e.target.value) ?? "" } : {}) })} /></div>)}
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : vehicle ? "Save changes" : "Add vehicle"}</Button></div>
  </form></Modal>;
}