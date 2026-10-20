import { useState } from "react";
import { queryOptions, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Pencil, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui-bits";
import { listTicketTemplates, saveTicketTemplate, setTicketTemplateActive } from "@/lib/ticket-templates.functions";
import { ticketTemplateSchema } from "@/lib/ticket-templates";

export const ticketTemplatesQuery = () => queryOptions({ queryKey: ["ticket-templates"], queryFn: () => listTicketTemplates() });
type Template = Awaited<ReturnType<typeof listTicketTemplates>>[number];
export function TicketTemplates() {
  const { data } = useSuspenseQuery(ticketTemplatesQuery());
  const [editing, setEditing] = useState<Template | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const save = useServerFn(saveTicketTemplate);
  const toggle = useServerFn(setTicketTemplateActive);
  const qc = useQueryClient();
  const row = editing && editing !== "new" ? editing : undefined;
  const refresh = () => Promise.all(["ticket-templates", "record-changes"].map(key => qc.invalidateQueries({ queryKey: [key] })));
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5"><h1 className="flex items-center gap-2 text-3xl font-semibold"><Ticket className="size-7 text-primary" />Ticket templates</h1><Button onClick={() => setEditing("new")}><Plus className="size-4" />New template</Button></div>
    <ul className="divide-y divide-border">{data.map(template => <li key={template.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
      <div className="min-w-0 flex-1 break-words"><h2 className="font-semibold">{template.name}</h2><p className="text-sm text-muted-foreground">{template.violation} · ${Number(template.fine_amount).toFixed(2)}{template.location ? ` · ${template.location}` : ""}</p>{template.notes && <p className="mt-1 whitespace-pre-wrap text-sm">{template.notes}</p>}</div>
      <div className="flex items-center gap-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={template.active} disabled={busy} onChange={async e => { setBusy(true); try { await toggle({ data: { id: template.id, active: e.target.checked } }); await refresh(); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update template"); } finally { setBusy(false); } }} />Active</label><Button variant="outline" size="sm" onClick={() => setEditing(template)}><Pencil className="size-4" />Edit</Button></div>
    </li>)}</ul>
    {!data.length && <p className="py-12 text-center text-muted-foreground">No ticket templates.</p>}
    {editing && <Modal open title={row ? "Edit ticket template" : "New ticket template"} onClose={() => setEditing(null)}><form className="space-y-4" onSubmit={async e => {
      e.preventDefault(); const values = Object.fromEntries(new FormData(e.currentTarget)); setBusy(true);
      try { const parsed = ticketTemplateSchema.parse(values); await save({ data: { ...parsed, id: row?.id } }); await refresh(); setEditing(null); toast.success("Ticket template saved"); }
      catch (error) { toast.error(error instanceof Error ? error.message : "Could not save template"); } finally { setBusy(false); }
    }}>
      <label className="block"><span className="field-label">Template name</span><input name="name" required maxLength={120} defaultValue={row?.name} className="field-input" /></label>
      <label className="block"><span className="field-label">Violation</span><input name="violation" required maxLength={200} defaultValue={row?.violation} className="field-input" /></label>
      <label className="block"><span className="field-label">Fine amount ($)</span><input name="fine_amount" type="number" required min="0" max="99999999.99" step="0.01" defaultValue={row?.fine_amount} className="field-input" /></label>
      <label className="block"><span className="field-label">Location</span><input name="location" maxLength={200} defaultValue={row?.location} className="field-input" /></label>
      <label className="block"><span className="field-label">Notes</span><textarea name="notes" maxLength={2000} rows={3} defaultValue={row?.notes} className="field-input" /></label>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button disabled={busy}>Save template</Button></div>
    </form></Modal>}
  </>;
}