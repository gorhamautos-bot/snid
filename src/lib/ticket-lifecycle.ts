import { ticketRetentionCutoff } from './ticket-search';
export function restoredTicketCutoff(now: Date): string {
 const year = now.getUTCFullYear()-2, month=now.getUTCMonth();
 const day=Math.min(now.getUTCDate(),new Date(Date.UTC(year,month+1,0)).getUTCDate());
 return new Date(Date.UTC(year,month,day,now.getUTCHours(),now.getUTCMinutes(),now.getUTCSeconds(),now.getUTCMilliseconds())).toISOString();
}
export function activeTicketFilter(now: Date) { return `and(restored_at.is.null,created_at.gte.${ticketRetentionCutoff(now)}),restored_at.gte.${restoredTicketCutoff(now)}`; }
export function isActiveTicket(t: {created_at:string;removed_at:string|null;restored_at:string|null}, now: Date) { return t.removed_at===null && (t.restored_at ? t.restored_at>=restoredTicketCutoff(now) : t.created_at>=ticketRetentionCutoff(now)); }
