import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button, Modal } from "@/components/ui-bits";
import { PersonLookupForm } from "@/components/person-lookup";
import { createPoliceReport, createTrafficTicket, listPersonIncidents } from "@/lib/incidents.functions";
import { incidentLabel, REPORT_ROLES, REPORT_STATUSES, REPORT_TYPES, TICKET_STATUSES, TRAFFIC_VIOLATIONS } from "@/lib/incident-input";
import { listTicketTemplates } from "@/lib/ticket-templates.functions";
import { ticketTemplateDefaults } from "@/lib/ticket-templates";

type Kind = "ticket" | "report";
const today = () => new Date().toISOString().slice(0, 10);

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="field-label">{label}</span>{children}</label>;
}

function IncidentForm({ kind, personId, onClose }: { kind: Kind; personId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const saveTicket = useServerFn(createTrafficTicket);
  const saveReport = useServerFn(createPoliceReport);
  const [busy, setBusy] = useState(false);
  const loadTemplates = useServerFn(listTicketTemplates);
  const { data: templates = [] } = useQuery({ queryKey: ["ticket-templates"], queryFn: () => loadTemplates(), enabled: kind === "ticket" });
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    try {
      if (kind === "ticket") {
        const r = await saveTicket({ data: { ...f, person_id: personId } as never });
        toast.success(`Traffic ticket ${r.ticket_number} issued`);
      } else {
        const r = await saveReport({ data: { ...f, person_id: personId } as never });
        toast.success(`Police report ${r.report_number} filed`);
      }
      await Promise.all(["incidents", "traffic-tickets", "person", "record-changes"].map((k) => qc.invalidateQueries({ queryKey: [k] })));
      onClose();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not save"); }
    finally { setBusy(false); }
  }
  return (
    <Modal open title={kind === "ticket" ? "Issue traffic ticket" : "File police report"} onClose={onClose}>
      <form className="space-y-3" onSubmit={submit}>
        {kind === "ticket" ? <>
          <Field label="Ticket template"><select aria-label="Ticket template" className="field-input" defaultValue="" onChange={e => {
            const template = templates.find(t => t.id === e.target.value);
            const form = e.currentTarget.form;
            if (!template || !form) return;
            for (const [name, value] of Object.entries(ticketTemplateDefaults(template))) {
              const field = form.elements.namedItem(name);
              if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) field.value = value;
            }
          }}><option value="">No template</option>{templates.filter(t => t.active).map(t => <option key={t.id} value={t.id}>{t.name} · ${Number(t.fine_amount).toFixed(2)}</option>)}</select></Field>
          <Field label="Violation"><input name="violation" list="traffic-violation-options" required maxLength={200} className="field-input" /><datalist id="traffic-violation-options">{TRAFFIC_VIOLATIONS.map(v => <option key={v} value={v} />)}</datalist></Field>
          <Field label="Violation date"><input name="violation_date" type="date" required defaultValue={today()} className="field-input" /></Field>
          <Field label="Location"><input name="location" className="field-input" /></Field>
          <Field label="Plate number"><input name="plate_number" className="field-input" /></Field>
          <Field label="Fine amount ($)"><input name="fine_amount" type="number" min="0" step="0.01" className="field-input" /></Field>
          <Field label="Issuing officer"><input name="officer_name" className="field-input" /></Field>
          <Field label="Status"><select name="status" className="field-input" defaultValue="unpaid">{TICKET_STATUSES.filter((s) => s !== "paid").map((s) => <option key={s} value={s}>{incidentLabel(s)}</option>)}</select></Field>
          <Field label="Notes"><textarea name="notes" rows={3} className="field-input" /></Field>
        </> : <>
          <Field label="Report type"><select name="report_type" required className="field-input" defaultValue="">{[<option key="" value="" disabled>— Choose type —</option>, ...REPORT_TYPES.map((v) => <option key={v}>{v}</option>)]}</select></Field>
          <Field label="Incident date"><input name="incident_date" type="date" required defaultValue={today()} className="field-input" /></Field>
          <Field label="Location"><input name="location" className="field-input" /></Field>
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
  return <>
    <section className="mt-8 border-b border-border pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Traffic tickets</h2><Button onClick={() => setAdding("ticket")}>+ Issue ticket</Button></div>
      {data?.tickets.length ? <ul className="mt-3 divide-y divide-border">{data.tickets.map((t) => <li key={t.id} className="py-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{t.ticket_number} · {t.violation}</span><span className="rounded-md bg-secondary px-2 py-0.5 text-xs">{incidentLabel(t.status)}</span></div><p className="text-muted-foreground">{t.violation_date}{t.location ? ` · ${t.location}` : ""}{t.plate_number ? ` · Plate ${t.plate_number}` : ""}{t.fine_amount != null ? ` · $${t.fine_amount}` : ""}{t.officer_name ? ` · Officer ${t.officer_name}` : ""}</p>{t.notes && <p className="mt-1">{t.notes}</p>}</li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">No traffic tickets.</p>}
    </section>
    <section className="mt-8 border-b border-border pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Police reports</h2><Button onClick={() => setAdding("report")}>+ File report</Button></div>
      {data?.reports.length ? <ul className="mt-3 divide-y divide-border">{data.reports.map((r) => <li key={r.id} className="py-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><span className="font-medium">{r.report_number} · {r.report_type}</span><span className="rounded-md bg-secondary px-2 py-0.5 text-xs">{incidentLabel(r.status)}</span></div><p className="text-muted-foreground">{r.incident_date}{r.location ? ` · ${r.location}` : ""} · Role: {incidentLabel(r.person_role)}{r.officer_name ? ` · Officer ${r.officer_name}` : ""}</p><p className="mt-1 whitespace-pre-wrap">{r.summary}</p></li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">No police reports.</p>}
    </section>
    {adding && <IncidentAddFlow kind={adding} personId={personId} onClose={() => setAdding(null)} />}
  </>;
}
