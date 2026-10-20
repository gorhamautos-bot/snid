import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Search, Pencil, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui-bits";
import { listTrafficTickets, updateTrafficTicket } from "@/lib/incidents.functions";
import { incidentLabel, TICKET_STATUSES } from "@/lib/incident-input";
import { emptyTicketFilters, ticketFiltersSchema, ticketUpdateSchema, type TicketFilters } from "@/lib/ticket-search";

export const ticketRegisterQuery = (filters = emptyTicketFilters) => queryOptions({ queryKey: ["traffic-tickets", filters], queryFn: () => listTrafficTickets({ data: filters }) });
type TicketRow = Awaited<ReturnType<typeof listTrafficTickets>>["tickets"][number];

function TicketEditor({ ticket, onClose }: { ticket: TicketRow; onClose: () => void }) {
  const save = useServerFn(updateTrafficTicket);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return <Modal open title={`Update ${ticket.ticket_number}`} onClose={onClose}>
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault();
      const values = Object.fromEntries(new FormData(e.currentTarget));
      setBusy(true);
      try {
        const data = ticketUpdateSchema.parse({ ...values, id: ticket.id, personId: ticket.person_id });
        await save({ data: { ...data, officer_name: data.officer_name ?? "" } });
        await Promise.all(["traffic-tickets", "incidents", "record-changes"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
        toast.success("Ticket updated"); onClose();
      } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update ticket"); }
      finally { setBusy(false); }
    }}>
      <p className="text-sm">{ticket.people.full_name} · {ticket.violation}</p>
      <label className="block"><span className="field-label">Ticket status</span><select className="field-input" name="status" defaultValue={ticket.status}>{TICKET_STATUSES.map((s) => <option key={s} value={s}>{incidentLabel(s)}</option>)}</select></label>
      <label className="block"><span className="field-label">Handling officer</span><input name="officer_name" className="field-input" maxLength={120} defaultValue={ticket.officer_name ?? ""} /></label>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : "Save ticket"}</Button></div>
    </form>
  </Modal>;
}

export function TicketRegister() {
  const [draft, setDraft] = useState<TicketFilters>(emptyTicketFilters);
  const [filters, setFilters] = useState<TicketFilters>(emptyTicketFilters);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<TicketRow | null>(null);
  const { data } = useSuspenseQuery(ticketRegisterQuery(filters));
  const set = (key: keyof TicketFilters, value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const apply = (next: TicketFilters) => { const result = ticketFiltersSchema.safeParse(next); if (!result.success) { setError(result.error.issues[0]?.message ?? "Check filters"); return; } setError(""); setDraft(next); setFilters(result.data); };
  return <section aria-label="Traffic ticket register" className="border-t border-border py-8">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><h2 className="flex items-center gap-2 text-xl font-semibold"><Ticket className="size-5 text-primary" />Traffic ticket register</h2><span className="text-xs text-muted-foreground">Retention: 36 months from issuance</span></div>
    <div className="mb-5 flex flex-wrap gap-2" aria-label="Ticket totals">
      {([['all', 'All issued'], ['unpaid', 'Unpaid'], ['paid', 'Paid']] as const).map(([status, label]) => <Button key={status} variant={filters.status === status ? "default" : "outline"} size="sm" onClick={() => apply({ ...draft, status })}>{label} · {data.summary[status]}</Button>)}
    </div>
    <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(e) => { e.preventDefault(); apply(draft); }}>
      <label><span className="field-label">Person name</span><input className="field-input" value={draft.person} onChange={(e) => set("person", e.target.value)} /></label>
      <label><span className="field-label">Officer name</span><input className="field-input" value={draft.officer} onChange={(e) => set("officer", e.target.value)} /></label>
      <label><span className="field-label">Violation date from</span><input type="date" className="field-input" value={draft.from} onChange={(e) => set("from", e.target.value)} /></label>
      <label><span className="field-label">Violation date to</span><input type="date" className="field-input" value={draft.to} onChange={(e) => set("to", e.target.value)} /></label>
      <label><span className="field-label">Ticket status</span><select className="field-input" value={draft.status} onChange={(e) => set("status", e.target.value)}><option value="all">All statuses</option>{TICKET_STATUSES.map((s) => <option key={s} value={s}>{incidentLabel(s)}</option>)}</select></label>
      <div className="flex gap-2 sm:col-span-2 lg:col-span-5"><Button type="submit" size="sm"><Search className="size-4" />Search tickets</Button><Button type="button" size="sm" variant="outline" onClick={() => apply(emptyTicketFilters)}>Reset filters</Button></div>
    </form>
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    <p role="status" className="mt-5 text-sm text-muted-foreground">{data.tickets.length} ticket{data.tickets.length === 1 ? "" : "s"} found</p>
    <ul className="mt-2 divide-y divide-border">{data.tickets.map((ticket) => <li key={ticket.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
      <div className="min-w-0 flex-1 break-words"><p className="font-medium">{ticket.ticket_number} · {ticket.violation}</p><Link className="text-sm text-primary underline underline-offset-4" to="/people/$id" params={{ id: ticket.person_id }}>{ticket.people.full_name}</Link><p className="mt-1 text-sm text-muted-foreground">Violation: {ticket.violation_date} · Issued: {ticket.created_at.slice(0, 10)}{ticket.plate_number ? ` · Plate ${ticket.plate_number}` : ""}</p><p className="text-sm text-muted-foreground">Officer: {ticket.officer_name || "Unassigned"}{ticket.fine_amount !== null ? ` · Fine $${Number(ticket.fine_amount).toFixed(2)}` : ""}</p></div>
      <div className="flex items-center gap-2"><span className="rounded-md bg-secondary px-2 py-1 text-xs font-medium">{incidentLabel(ticket.status)}</span><Button variant="outline" size="sm" onClick={() => setEditing(ticket)}><Pencil className="size-3.5" />Update ticket</Button></div>
    </li>)}</ul>
    {!data.tickets.length && <p className="py-6 text-sm text-muted-foreground">No tickets match these filters.</p>}
    {editing && <TicketEditor ticket={editing} onClose={() => setEditing(null)} />}
  </section>;
}