import { describe,it,expect } from 'vitest';
import { isActiveTicket,restoredTicketCutoff } from './ticket-lifecycle';
describe('ticket retention',()=>{
 const now=new Date('2026-10-20T08:00:00Z');
 const t={created_at:'2023-10-20T08:00:00Z',removed_at:null,restored_at:null};
 it('retains exactly 36 months but removes older tickets',()=>{expect(isActiveTicket(t,now)).toBe(true);expect(isActiveTicket({...t,created_at:'2023-10-20T07:59:59Z'},now)).toBe(false);});
 it('hides removed tickets',()=>expect(isActiveTicket({...t,removed_at:now.toISOString()},now)).toBe(false));
 it('gives restored old tickets 24 months from restoration',()=>{expect(isActiveTicket({...t,created_at:'2020-01-01T00:00:00Z',restored_at:'2024-10-20T08:00:00Z'},now)).toBe(true);expect(isActiveTicket({...t,restored_at:'2024-10-20T07:59:59Z'},now)).toBe(false);});
 it('clamps 24 calendar months on leap days',()=>expect(restoredTicketCutoff(new Date('2028-02-29T08:00:00Z'))).toBe('2026-02-28T08:00:00.000Z'));
});
