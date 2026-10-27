import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, Printer, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button, Modal } from "@/components/ui-bits";
import { PersonLookupForm } from "@/components/person-lookup";
import { useRecordPermissions } from "@/hooks/use-record-permissions";
import { createPoliceReport, createPoliceWarning, createTrafficTicket, listPersonIncidents, ticketFormDefaults } from "@/lib/incidents.functions";
import { combineAmPm, incidentLabel, isSpeedingViolation, MAX_TICKET_VIOLATIONS, REPORT_ROLES, REPORT_STATUSES, REPORT_TYPES, TICKET_ENHANCEMENTS, toTimeAmPm, TRAFFIC_VIOLATIONS, WARNING_TYPES } from "@/lib/incident-input";
import type { TicketViolation } from "@/lib/incident-input";
import { BANADIR_CITIES, BANADIR_STATE } from "@/lib/court-search";
import somaliPoliceForceAsset from "@/assets/somali-police-force.png.asset.json";

type Kind = "ticket" | "report" | "warning";
const today = () => new Date().toISOString().slice(0, 10);
const nowAmPm = () => {
  const n = new Date();
  const h = n.getHours();
  return { hour: String(h % 12 === 0 ? 12 : h % 12), minute: String(n.getMinutes()).padStart(2, "0"), period: h < 12 ? "AM" : "PM" };
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="field-label">{label}</span>{children}</label>;
}

type PrintedTicket = {
  violations: TicketViolation[];
  ticket_number: string;
  person_name: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  date_of_birth: string;
  address: string;
  national_id: string;
  driver_license_number: string;
  violation: string;
  violation_date: string;
  violation_time: string;
  location: string;
  plate_number: string;
  registration_number: string;
  fine_amount: string;
  officer_name: string;
  officer_badge: string;
  speed_limit: string;
  recorded_speed: string;
  enhancement: string;
  vehicle: string;
  status: string;
  notes: string;
};

function TicketPrintView({ ticket, onClose, onIssueAnother }: { ticket: PrintedTicket; onClose: () => void; onIssueAnother: () => void }) {
  const personRows: [string, string][] = [
    ["First name", ticket.first_name],
    ["Middle name", ticket.middle_name],
    ["Last name", ticket.last_name],
    ["Date of birth", ticket.date_of_birth],
    ["Address", ticket.address],
    ["ID number (NIRA)", ticket.national_id],
    ["Driver license number", ticket.driver_license_number],
  ];
  const ticketRows: [string, string][] = [
    ["Ticket number", ticket.ticket_number],
    ["Violation date", ticket.violation_date],
    ["Violation time", ticket.violation_time],
    ["Location", ticket.location],
    ["Plate number", ticket.plate_number],
    ["Registration number", ticket.registration_number],
    ["Fine amount", ticket.fine_amount ? `$${ticket.fine_amount}` : ""],
    ["Vehicle", ticket.vehicle],
    ["Speed limit", ticket.speed_limit ? `${ticket.speed_limit} km/h` : ""],
    ["Recorded speed", ticket.recorded_speed ? `${ticket.recorded_speed} km/h` : ""],
    ["Enhancement", ticket.enhancement],
    ["Status", incidentLabel(ticket.status)],
  ];
  const officerRows: [string, string][] = [
    ["Issuing officer", ticket.officer_name],
    ["Badge number", ticket.officer_badge],
  ];
  const renderRows = (rows: [string, string][]) => (
    <dl className="space-y-2 text-sm">
      {rows.filter(([, v]) => v).map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 border-b border-border pb-1.5">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="text-right font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <Modal open title="Ticket saved" onClose={onClose}>
      <div className="ticket-print rounded-xl border border-border bg-card p-5">
        <img src={somaliPoliceForceAsset.url} alt="Somali Police Force emblem" width={422} height={473} className="mx-auto h-24 w-auto" />
        <p className="mt-2 text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground">Somalia Police Force</p>
        <h3 className="mt-1 text-center text-lg font-bold">Traffic ticket {ticket.ticket_number}</h3>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Person issued the ticket</p>
        <div className="mt-2">{renderRows(personRows)}</div>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Violation — reason for the ticket</p>
        <div className="mt-2">{renderRows(ticketRows)}</div>
        <ol className="mt-4 space-y-3">{ticket.violations.map((v, i) => <li key={i} className="border-b border-border pb-2 text-sm">
          <p className="font-semibold">{i + 1}. {v.violation}</p>
          {v.speed_limit != null && <p>Speed limit: {v.speed_limit} km/h · Driver's speed: {v.recorded_speed} km/h</p>}
          {v.enhancement && <p>Enhanced: {v.enhancement}</p>}
        </li>)}</ol>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Issuing officer</p>
        <div className="mt-2">{renderRows(officerRows)}</div>
        {ticket.notes && <p className="mt-3 whitespace-pre-wrap text-sm"><span className="text-muted-foreground">Notes: </span>{ticket.notes}</p>}
        <p className="mt-4 text-xs text-muted-foreground">This ticket is attached to the person's record. Payment is made at the court.</p>
      </div>
      <div className="mt-4 flex flex-wrap justify-end gap-2 print:hidden">
        <Button type="button" variant="outline" onClick={onIssueAnother}><Plus className="size-4" /> Issue another ticket</Button>
        <Button type="button" variant="outline" onClick={onClose}>Done</Button>
        <Button type="button" onClick={() => window.print()}><Printer className="size-4" aria-hidden="true" /> Print ticket</Button>
      </div>
    </Modal>
  );
}

function IncidentForm({ kind, personId, onClose }: { kind: Kind; personId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const saveTicket = useServerFn(createTrafficTicket);
  const saveReport = useServerFn(createPoliceReport);
  const saveWarning = useServerFn(createPoliceWarning);
  const [busy, setBusy] = useState(false);
  const [printed, setPrinted] = useState<PrintedTicket | null>(null);
  const [vehicleDesc, setVehicleDesc] = useState("");
  const [violationRows, setViolationRows] = useState([{ id: 0, violation: "", enhanced: false }]);
  const [nextViolationId, setNextViolationId] = useState(1);
  function updateViolation(id: number, change: { violation?: string; enhanced?: boolean }) {
    setViolationRows(rows => rows.map(row => row.id === id ? { ...row, ...change } : row));
  }
  const loadDefaults = useServerFn(ticketFormDefaults);
  const { data: defaults } = useQuery({ queryKey: ["ticket-defaults", personId], queryFn: () => loadDefaults({ data: { personId } }), enabled: kind === "ticket" });
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const location = [f["location_city"], f["location_state"]].filter(Boolean).join(", ");
    setBusy(true);
    try {
      if (kind === "ticket") {
        const violation_time = combineAmPm(f["violation_hour"] ?? "", f["violation_minute"] ?? "", f["violation_ampm"] ?? "");
        const violations = violationRows.map(row => ({
          violation: row.violation,
          speed_limit: isSpeedingViolation(row.violation) ? f[`speed_limit_${row.id}`] : undefined,
          recorded_speed: isSpeedingViolation(row.violation) ? f[`recorded_speed_${row.id}`] : undefined,
          enhancement: row.enhanced ? f[`enhancement_${row.id}`] : undefined,
        }));
        const r = await saveTicket({ data: { location, ...f, violations, violation_time, person_id: personId } as never });
        toast.success(`Traffic ticket ${r.ticket_number} issued`);
        const { data: person } = await supabase.from("people").select("full_name, first_name, middle_name, last_name, date_of_birth, address, city, state, zip_code, country, national_id, driver_license_number").eq("id", personId).single();
        const address = [person?.address, person?.city, person?.state, person?.zip_code, person?.country].filter(Boolean).join(", ");
        setPrinted({
          violations: r.violations,
          ticket_number: r.ticket_number,
          person_name: person?.full_name ?? "",
          first_name: person?.first_name ?? "",
          middle_name: person?.middle_name ?? "",
          last_name: person?.last_name ?? "",
          date_of_birth: person?.date_of_birth ?? "",
          address,
          national_id: person?.national_id ?? "",
          driver_license_number: person?.driver_license_number ?? "",
          violation: r.violations.map(v => v.violation).join("; "),
          violation_date: f["violation_date"] ?? "",
          violation_time: toTimeAmPm(violation_time) ?? "",
          location,
          plate_number: f["plate_number"] ?? "",
          registration_number: f["registration_number"] ?? "",
          fine_amount: f["fine_amount"] ?? "",
          officer_name: f["officer_name"] ?? "",
          officer_badge: f["officer_badge"] ?? "",
          speed_limit: "",
          recorded_speed: "",
          enhancement: "",
          vehicle: vehicleDesc,
          status: f["status"] ?? "unpaid",
          notes: f["notes"] ?? "",
        });
      } else if (kind === "warning") {
        const r = await saveWarning({ data: { location, ...f, person_id: personId } as never });
        toast.success(`Police warning ${r.warning_number} issued`);
      } else {
        const r = await saveReport({ data: { location, ...f, person_id: personId } as never });
        toast.success(`Police report ${r.report_number} filed`);
      }
      await Promise.all(["incidents", "traffic-tickets", "person", "record-changes"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      if (kind !== "ticket") onClose();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not save"); }
    finally { setBusy(false); }
  }
  if (printed) return <TicketPrintView ticket={printed} onClose={onClose} onIssueAnother={() => {
    setPrinted(null);
    setVehicleDesc("");
    setViolationRows([{ id: 0, violation: "", enhanced: false }]);
    setNextViolationId(1);
  }} />;
  return (
    <Modal open title={kind === "ticket" ? "Issue traffic ticket" : kind === "warning" ? "Issue police warning" : "File police report"} onClose={onClose}>
      <form className="space-y-3" onSubmit={submit}>
        {kind === "ticket" ? <>
          <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">Violations</h3><span className="text-sm text-muted-foreground">{violationRows.length} / {MAX_TICKET_VIOLATIONS}</span></div>
          <datalist id="traffic-violation-options">{TRAFFIC_VIOLATIONS.map(v => <option key={v} value={v} />)}</datalist>
          {violationRows.map((row, index) => <fieldset key={row.id} className="space-y-3 border-b border-border pb-4">
            <div className="flex items-center justify-between gap-2"><legend className="text-sm font-medium">Violation {index + 1}</legend>
              <Button type="button" variant="ghost" aria-label={`Remove violation ${index + 1}`} title="Remove violation" disabled={violationRows.length === 1} onClick={() => setViolationRows(rows => rows.filter(v => v.id !== row.id))}><Trash2 className="size-4" /></Button>
            </div>
            <Field label={`Violation ${index + 1}`}><input name={`violation_${row.id}`} list="traffic-violation-options" required maxLength={200} className="field-input" value={row.violation} onChange={e => updateViolation(row.id, { violation: e.target.value })} /></Field>
            {isSpeedingViolation(row.violation) && <div className="grid grid-cols-2 gap-3">
              <Field label="Speed limit (km/h)"><input name={`speed_limit_${row.id}`} type="number" min="1" max="400" step="1" required className="field-input" placeholder="Posted limit" /></Field>
              <Field label="Driver's speed (km/h)"><input name={`recorded_speed_${row.id}`} type="number" min="1" max="400" step="1" required className="field-input" placeholder="Measured speed" /></Field>
            </div>}
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={row.enhanced} onChange={e => updateViolation(row.id, { enhanced: e.target.checked })} /> Enhanced — add a second offense</label>
            {row.enhanced && <Field label="Enhancement offense"><select name={`enhancement_${row.id}`} required className="field-input" defaultValue="">{[<option key="" value="" disabled>— Choose offense —</option>, ...TICKET_ENHANCEMENTS.map(v => <option key={v}>{v}</option>)]}</select></Field>}
          </fieldset>)}
          <Button type="button" variant="outline" disabled={violationRows.length >= MAX_TICKET_VIOLATIONS} onClick={() => {
            if (violationRows.length >= MAX_TICKET_VIOLATIONS) return;
            setViolationRows(rows => [...rows, { id: nextViolationId, violation: "", enhanced: false }]);
            setNextViolationId(id => id + 1);
          }}><Plus className="size-4" /> Add violation</Button>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Violation date"><input name="violation_date" type="date" required defaultValue={today()} className="field-input" /></Field>
            <div>
              <span className="field-label">Violation time</span>
              <div className="grid grid-cols-3 gap-1.5">
                <select name="violation_hour" aria-label="Violation hour" className="field-input" defaultValue={nowAmPm().hour}>{Array.from({ length: 12 }, (_, i) => <option key={i + 1} value={i + 1}>{String(i + 1).padStart(2, "0")}</option>)}</select>
                <select name="violation_minute" aria-label="Violation minute" className="field-input" defaultValue={nowAmPm().minute}>{Array.from({ length: 60 }, (_, i) => <option key={i} value={String(i).padStart(2, "0")}>{String(i).padStart(2, "0")}</option>)}</select>
                <select name="violation_ampm" aria-label="AM or PM" className="field-input" defaultValue={nowAmPm().period}><option>AM</option><option>PM</option></select>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="State"><select name="location_state" className="field-input" defaultValue={BANADIR_STATE}><option value={BANADIR_STATE}>{BANADIR_STATE}</option></select></Field>
            <Field label="City"><select name="location_city" required className="field-input" defaultValue="">{[<option key="" value="" disabled>— Choose city —</option>, ...BANADIR_CITIES.map((c) => <option key={c} value={c}>{c}</option>)]}</select></Field>
          </div>
          <Field label="Vehicle (saved on profile)"><select aria-label="Vehicle" className="field-input" defaultValue="" onChange={e => {
            const vehicle = defaults?.vehicles.find(v => v.id === e.target.value);
            const form = e.currentTarget.form;
            if (!form) return;
            const plate = form.elements.namedItem("plate_number");
            if (plate instanceof HTMLInputElement) plate.value = vehicle?.plate_number ?? "";
            const registration = form.elements.namedItem("registration_number");
            if (registration instanceof HTMLInputElement) registration.value = vehicle?.registration_number ?? "";
            setVehicleDesc(vehicle ? [vehicle.year, vehicle.make, vehicle.model, vehicle.color].filter(Boolean).join(" ") : "");
          }}><option value="">No linked vehicle</option>{(defaults?.vehicles ?? []).map(v => <option key={v.id} value={v.id}>{[v.year, v.make, v.model, v.color].filter(Boolean).join(" ")}{v.plate_number ? ` · ${v.plate_number}` : ""}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Plate number"><input name="plate_number" className="field-input" /></Field>
            <Field label="Registration number"><input name="registration_number" className="field-input" /></Field>
          </div>
          <Field label="Total fine amount ($)"><input name="fine_amount" type="number" min="0" step="0.01" className="field-input" /></Field>
          <Field label="Issuing officer"><input key={defaults?.officer_name ?? "loading"} name="officer_name" className="field-input" defaultValue={defaults?.officer_name ?? ""} /></Field>
          <Field label="Badge number"><input key={defaults?.officer_badge ?? "loading"} name="officer_badge" className="field-input" defaultValue={defaults?.officer_badge ?? ""} placeholder="Your badge number" /></Field>
          <Field label="Notes"><textarea name="notes" rows={3} className="field-input" /></Field>
        </> : kind === "warning" ? <>
          <Field label="Warning type"><select name="warning_type" required className="field-input" defaultValue="">{[<option key="" value="" disabled>— Choose type —</option>, ...WARNING_TYPES.map((v) => <option key={v}>{v}</option>)]}</select></Field>
          <Field label="Date issued"><input name="issued_date" type="date" required defaultValue={today()} className="field-input" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="State"><select name="location_state" className="field-input" defaultValue={BANADIR_STATE}><option value={BANADIR_STATE}>{BANADIR_STATE}</option></select></Field>
            <Field label="City"><select name="location_city" required className="field-input" defaultValue="">{[<option key="" value="" disabled>— Choose city —</option>, ...BANADIR_CITIES.map((c) => <option key={c} value={c}>{c}</option>)]}</select></Field>
          </div>
          <Field label="Warning details"><textarea name="summary" required rows={4} className="field-input" placeholder="What the person was warned about…" /></Field>
          <Field label="Issuing officer"><input name="officer_name" className="field-input" /></Field>
        </> : <>
          <Field label="Report type"><select name="report_type" required className="field-input" defaultValue="">{[<option key="" value="" disabled>— Choose type —</option>, ...REPORT_TYPES.map((v) => <option key={v}>{v}</option>)]}</select></Field>
          <Field label="Incident date"><input name="incident_date" type="date" required defaultValue={today()} className="field-input" /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="State"><select name="location_state" className="field-input" defaultValue={BANADIR_STATE}><option value={BANADIR_STATE}>{BANADIR_STATE}</option></select></Field>
            <Field label="City"><select name="location_city" required className="field-input" defaultValue="">{[<option key="" value="" disabled>— Choose city —</option>, ...BANADIR_CITIES.map((c) => <option key={c} value={c}>{c}</option>)]}</select></Field>
          </div>
          <Field label="Person's role"><select name="person_role" className="field-input" defaultValue="subject">{REPORT_ROLES.map((s) => <option key={s} value={s}>{incidentLabel(s)}</option>)}</select></Field>
          <Field label="Summary of incident"><textarea name="summary" required rows={5} className="field-input" /></Field>
          <Field label="Reporting officer"><input name="officer_name" className="field-input" /></Field>
          <Field label="Status"><select name="status" className="field-input" defaultValue="open">{REPORT_STATUSES.map((s) => <option key={s} value={s}>{incidentLabel(s)}</option>)}</select></Field>
        </>}
        <div className="flex justify-end gap-2 pt-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</Button></div>
      </form>
    </Modal>
  );
}

/** Pick a person (lookup rules follow the page), then open the ticket/report form. */
export function IncidentAddFlow({ kind, personId: fixedPerson, onClose }: { kind: Kind; personId?: string; onClose: () => void }) {
  const [personId, setPersonId] = useState(fixedPerson ?? "");
  if (!personId) return <Modal open title="Select person" onClose={onClose}><PersonLookupForm onSelect={setPersonId} /></Modal>;
  return <IncidentForm kind={kind} personId={personId} onClose={onClose} />;
}

export function PersonIncidentSections({ personId }: { personId: string }) {
  const load = useServerFn(listPersonIncidents);
  const { data } = useQuery({ queryKey: ["incidents", personId], queryFn: () => load({ data: { personId } }) });
  const [adding, setAdding] = useState<Kind | null>(null);
  // Delegated access control: an "issue" restriction hides creation actions.
  const { canIssue } = useRecordPermissions();
  return <>
    <section className="mt-8 border-b border-border pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Traffic tickets</h2>{canIssue && <Button onClick={() => setAdding("ticket")}>+ Issue ticket</Button>}</div>
      {data?.tickets.length ? <ul className="mt-3 divide-y divide-border">{data.tickets.map((t) => <li key={t.id} className="py-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{t.ticket_number} · {t.violation}</span><span className="rounded-md bg-secondary px-2 py-0.5 text-xs">{incidentLabel(t.status)}</span></div><p className="text-muted-foreground">{t.violation_date}{toTimeAmPm(t.violation_time) ? ` · ${toTimeAmPm(t.violation_time)}` : ""}{t.location ? ` · ${t.location}` : ""}{t.plate_number ? ` · Plate ${t.plate_number}` : ""}{t.registration_number ? ` · Reg ${t.registration_number}` : ""}{t.fine_amount != null ? ` · $${t.fine_amount}` : ""}{t.officer_name ? ` · Officer ${t.officer_name}` : ""}{t.speed_limit != null && t.recorded_speed != null ? ` · ${t.recorded_speed} in a ${t.speed_limit} km/h zone` : ""}{t.enhancement ? ` · Enhanced: ${t.enhancement}` : ""}</p>{t.notes && <p className="mt-1">{t.notes}</p>}</li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">No traffic tickets.</p>}
    </section>
    <section className="mt-8 border-b border-border pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Police reports</h2>{canIssue && <Button onClick={() => setAdding("report")}>+ File report</Button>}</div>
      {data?.reports.length ? <ul className="mt-3 divide-y divide-border">{data.reports.map((r) => <li key={r.id} className="py-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{r.report_number} · {r.report_type}</span><span className="rounded-md bg-secondary px-2 py-0.5 text-xs">{incidentLabel(r.status)}</span></div><p className="text-muted-foreground">{r.incident_date}{r.location ? ` · ${r.location}` : ""} · Role: {incidentLabel(r.person_role)}{r.officer_name ? ` · Officer ${r.officer_name}` : ""}</p><p className="mt-1 whitespace-pre-wrap">{r.summary}</p></li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">No police reports.</p>}
    </section>
    <section className="mt-8 border-b border-border pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Police warnings</h2>{canIssue && <Button onClick={() => setAdding("warning")}>+ Issue warning</Button>}</div>
      {data?.warnings.length ? <ul className="mt-3 divide-y divide-border">{data.warnings.map((w) => <li key={w.id} className="py-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{w.warning_number} · {w.warning_type}</span><span className="rounded-md bg-secondary px-2 py-0.5 text-xs">Warning</span></div><p className="text-muted-foreground">{w.issued_date}{w.location ? ` · ${w.location}` : ""}{w.officer_name ? ` · Officer ${w.officer_name}` : ""}</p><p className="mt-1 whitespace-pre-wrap">{w.summary}</p></li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">No police warnings.</p>}
    </section>
    {adding && <IncidentAddFlow kind={adding} personId={personId} onClose={() => setAdding(null)} />}
  </>;
}
