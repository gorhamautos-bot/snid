import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Search, Pencil, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui-bits";
import { listTrafficTickets, processTrafficTicket, assignTrafficTicket, recordTicketPayment, ticketProcessingAccess } from "@/lib/incidents.functions";
import { incidentLabel, TICKET_STATUSES } from "@/lib/incident-input";
import { ticketPaymentBalance, ticketPaymentSchema, ticketProcessingSchema } from "@/lib/ticket-processing";
import { emptyTicketFilters, ticketFiltersSchema, type TicketFilters } from "@/lib/ticket-search";
import { finesCollectionTotals } from "@/lib/fines-collection";
import { isTicketCourtPage } from "@/lib/ticket-location";

export const ticketRegisterQuery = (filters = emptyTicketFilters) => queryOptions({ queryKey: ["traffic-tickets", filters], queryFn: () => listTrafficTickets({ data: filters }) });
export const ticketAccessQuery = () => queryOptions({ queryKey: ["ticket-processing-access"], queryFn: () => ticketProcessingAccess() });
type TicketRow = Awaited<ReturnType<typeof listTrafficTickets>>["tickets"][number];

function TicketEditor({ ticket, officers, courtPage, onClose }: { ticket: TicketRow; officers: { id: string; name: string }[]; courtPage: boolean; onClose: () => void }) {
  const save = useServerFn(processTrafficTicket);
  const assign = useServerFn(assignTrafficTicket);
  const pay = useServerFn(recordTicketPayment);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const balance = ticketPaymentBalance(ticket.fine_amount, ticket.ticket_payments);
  const refresh = async () => { await Promise.all(["traffic-tickets", "incidents", "record-changes"].map((key) => qc.invalidateQueries({ queryKey: [key] }))); onClose(); };
  return <Modal open title={`Process ${ticket.ticket_number}`} onClose={onClose}>
    <form className="space-y-4" aria-label="Ticket assignment" onSubmit={async (e) => {
      e.preventDefault(); const values = Object.fromEntries(new FormData(e.currentTarget)); setBusy(true);
      try {
        const input = { ...values, id: ticket.id, personId: ticket.person_id };
        if (courtPage) {
          const data = ticketProcessingSchema.parse(input);
          await save({ data: { ...data, assigned_officer_id: data.assigned_officer_id ?? "", due_date: data.due_date ?? "" } });
        } else {
          const data = ticketProcessingSchema.omit({ status: true }).parse(input);
          await assign({ data: { ...data, assigned_officer_id: data.assigned_officer_id ?? "", due_date: data.due_date ?? "" } });
        }
        toast.success("Ticket processing saved"); await refresh();
      } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update ticket"); }
      finally { setBusy(false); }
    }}>
      <p className="text-sm">{ticket.people.full_name} · {ticket.violation}</p>
      {courtPage ? <label className="block"><span className="field-label">Court disposition</span><select aria-label="Processing status" className="field-input" name="status" defaultValue={ticket.status}>{TICKET_STATUSES.map((s) => <option key={s} value={s} disabled={s === "paid" && ticket.status !== "paid" && (balance.balance !== 0 || ticket.fine_amount === null || ticket.fine_amount <= 0)}>{incidentLabel(s)}</option>)}</select></label> : <p className="text-sm">Status: {incidentLabel(ticket.status)}</p>}
      <label className="block"><span className="field-label">Assigned officer</span><select aria-label="Assigned officer" name="assigned_officer_id" className="field-input" defaultValue={ticket.assigned_officer_id ?? ""}><option value="">Unassigned</option>{officers.map((officer) => <option key={officer.id} value={officer.id}>{officer.name}</option>)}</select></label>
      <label className="block"><span className="field-label">Due date</span><input aria-label="Due date" name="due_date" type="date" className="field-input" defaultValue={ticket.due_date ?? ""} /></label>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : "Save ticket"}</Button></div>
    </form>
    <div className="mt-6 border-t border-border pt-5">
      <h3 className="font-semibold">Payment tracking</h3>
      <p className="mt-2 text-sm">Recorded: ${balance.paid.toFixed(2)} · Balance: {balance.balance === null ? "Fine not set" : `$${balance.balance.toFixed(2)}`}</p>
      <ul className="mt-3 divide-y divide-border">{ticket.ticket_payments.map((payment) => <li key={payment.id} className="break-words py-2 text-sm">{payment.payment_date} · ${Number(payment.amount).toFixed(2)} · {payment.reference}</li>)}</ul>
      {courtPage && ticket.status === "unpaid" && balance.balance !== null && balance.balance > 0 && <form className="mt-4 space-y-3" aria-label="Record ticket payment" onSubmit={async (e) => {
        e.preventDefault(); const values = Object.fromEntries(new FormData(e.currentTarget)); setBusy(true);
        try { const data = ticketPaymentSchema.parse({ ...values, ticketId: ticket.id, personId: ticket.person_id }); await pay({ data }); toast.success("Payment recorded"); await refresh(); }
        catch (error) { toast.error(error instanceof Error ? error.message : "Could not record payment"); }
        finally { setBusy(false); }
      }}>
        <label className="block"><span className="field-label">Amount ($)</span><input aria-label="Payment amount" className="field-input" name="amount" type="number" min="0.01" max={balance.balance} step="0.01" required /></label>
        <label className="block"><span className="field-label">Payment date</span><input aria-label="Payment date" className="field-input" name="payment_date" type="date" required defaultValue={new Date().toISOString().slice(0,10)} max={new Date().toISOString().slice(0,10)} /></label>
        <label className="block"><span className="field-label">Receipt / payment reference</span><input aria-label="Payment reference" className="field-input" name="reference" required maxLength={120} /></label>
        <Button type="submit" disabled={busy}>Record payment</Button>
      </form>}
    </div>
  </Modal>;
}

export function TicketRegister({ collection = false }: { collection?: boolean }) {
  const { pathname } = useLocation();
  const courtPage = isTicketCourtPage(pathname);
  const initialFilters = collection ? { ...emptyTicketFilters, status: "unpaid" as const } : emptyTicketFilters;
  const [draft, setDraft] = useState<TicketFilters>(initialFilters);
  const [filters, setFilters] = useState<TicketFilters>(initialFilters);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<TicketRow | null>(null);
  const { data } = useSuspenseQuery(ticketRegisterQuery(filters));
  const { data: access } = useSuspenseQuery(ticketAccessQuery());
  const totals = finesCollectionTotals(data.tickets);
  const set = (key: keyof TicketFilters, value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const apply = (next: TicketFilters) => { const result = ticketFiltersSchema.safeParse(next); if (!result.success) { setError(result.error.issues[0]?.message ?? "Check filters"); return; } setError(""); setDraft(next); setFilters(result.data); };
  return <section aria-label="Traffic ticket register" className="border-t border-border py-8">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><h2 className="flex items-center gap-2 text-xl font-semibold"><Ticket className="size-5 text-primary" />{collection ? "Fine ledger" : "Ticket processing"}</h2><span className="text-xs text-muted-foreground">Active tickets</span></div>
    {collection && <><dl className="mb-6 grid grid-cols-2 gap-4 border-y border-border py-5"><div><dt className="text-sm text-muted-foreground">Outstanding · filtered tickets</dt><dd className="mt-1 text-2xl font-semibold text-destructive">${totals.outstanding.toFixed(2)}</dd></div><div><dt className="text-sm text-muted-foreground">Collected · filtered tickets</dt><dd className="mt-1 text-2xl font-semibold text-primary">${totals.collected.toFixed(2)}</dd></div></dl>{totals.missing > 0 && <p role="status" className="mb-4 text-sm text-destructive">{totals.missing} unpaid tickets have no fine amount set.</p>}</>}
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
      <div className="min-w-0 flex-1 break-words"><p className="font-medium">{ticket.ticket_number} · {ticket.violation}</p><Link className="text-sm text-primary underline underline-offset-4" to="/people/$id" params={{ id: ticket.person_id }}>{ticket.people.full_name}</Link><p className="mt-1 text-sm text-muted-foreground">Violation: {ticket.violation_date} · Issued: {ticket.created_at.slice(0, 10)}{ticket.plate_number ? ` · Plate ${ticket.plate_number}` : ""}</p><p className="text-sm text-muted-foreground">Officer: {ticket.officer_name || "Unassigned"}{ticket.fine_amount !== null ? ` · Fine $${Number(ticket.fine_amount).toFixed(2)}` : ""}</p><p className="text-sm text-muted-foreground">Due: {ticket.due_date ?? "Not set"} · Recorded payments: ${ticketPaymentBalance(ticket.fine_amount, ticket.ticket_payments).paid.toFixed(2)} · Balance: {ticketPaymentBalance(ticket.fine_amount, ticket.ticket_payments).balance === null ? "Not set" : `$${ticketPaymentBalance(ticket.fine_amount, ticket.ticket_payments).balance?.toFixed(2)}`}</p></div>
      <div className="flex items-center gap-2"><span className="rounded-md bg-secondary px-2 py-1 text-xs font-medium">{incidentLabel(ticket.status)}</span>{access.allowed && <Button variant="outline" size="sm" onClick={() => setEditing(ticket)}><Pencil className="size-3.5" />{collection ? "Payment details" : courtPage ? "Process ticket" : "Assign / review"}</Button>}</div>
    </li>)}</ul>
    {!data.tickets.length && <p className="py-6 text-sm text-muted-foreground">No tickets match these filters.</p>}
    {editing && access.allowed && <TicketEditor ticket={editing} officers={access.officers} courtPage={courtPage} onClose={() => setEditing(null)} />}
  </section>;
}