import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
export const listTicketRetention=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const staff=await context.supabase.rpc('is_staff',{_user_id:context.userId});
 if(staff.error||!staff.data) throw new Error('Staff access required');
 const [events,access]=await Promise.all([context.supabase.from('ticket_retention_events').select('id,ticket_id,ticket_number,event_type,occurred_at').order('occurred_at',{ascending:false}).limit(50),context.supabase.rpc('can_delete_records',{_user_id:context.userId})]);
 if(events.error||access.error) throw new Error('Could not load ticket removal notices');
 const removed=[];
 for(let offset=0;;offset+=500){
  const {data,error}=await context.supabase.from('traffic_tickets').select('id,ticket_number,violation,removed_at,people!inner(full_name)').not('removed_at','is',null).is('restored_at',null).order('removed_at',{ascending:false}).order('id').range(offset,offset+499);
  if(error) throw new Error('Could not load removed tickets');
  removed.push(...(data??[]));if(!data||data.length<500)break;
 }
 return {events:events.data??[],removed,canRestore:Boolean(access.data)};
});
export const restoreTrafficTicket=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator(data=>z.object({ticketId:z.string().uuid()}).parse(data)).handler(async({data,context})=>{
 const result=await context.supabase.rpc('restore_traffic_ticket',{_ticket_id:data.ticketId});if(result.error)throw new Error(result.error.message);return {restoredAt:result.data};
});
