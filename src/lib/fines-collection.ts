import { ticketPaymentBalance } from "./ticket-processing";

type FineTicket = { status: string; fine_amount: number | null; ticket_payments: { amount: number }[] };
export function finesCollectionTotals(tickets: readonly FineTicket[]) {
  let collected = 0, outstanding = 0, missing = 0;
  for (const ticket of tickets) {
    const balance = ticketPaymentBalance(ticket.fine_amount, ticket.ticket_payments);
    collected += Math.round(balance.paid * 100);
    if (ticket.status === "unpaid") {
      if (balance.balance === null) missing++;
      else outstanding += Math.round(balance.balance * 100);
    }
  }
  return { collected: collected / 100, outstanding: outstanding / 100, missing };
}