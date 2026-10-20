import { useEffect,useState } from 'react';
import { useQuery,useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArchiveRestore,CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui-bits';
import { listTicketRetention,restoreTrafficTicket } from '@/lib/ticket-retention.functions';
export function TicketRetentionNotice({publicPage=false}:{publicPage?:boolean}){
 const [staff,setStaff]=useState(!publicPage),[busy,setBusy]=useState(false);
 const [selected,setSelected]=useState<{id:string;ticket_number:string}|null>(null);
 const load=useServerFn(listTicketRetention),restore=useServerFn(restoreTrafficTicket),qc=useQueryClient();
 useEffect(()=>{
  if(!publicPage)return;
  let active=true;
  async function check(){const {data}=await supabase.auth.getUser();if(!data.user){if(active)setStaff(false);return;}const result=await supabase.rpc('is_staff',{_user_id:data.user.id});if(active)setStaff(!result.error&&Boolean(result.data));}
  void check();
  const {data:listener}=supabase.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){setStaff(false);qc.removeQueries({queryKey:['ticket-retention']});}else if(event==='SIGNED_IN')setTimeout(()=>void check(),0);});
  return ()=>{active=false;listener.subscription.unsubscribe();};
 },[publicPage,qc]);
 const {data,error,isPending}=useQuery({queryKey:['ticket-retention'],queryFn:()=>load(),enabled:staff});
 if(!staff)return publicPage?<p className="border-b border-border py-4 text-sm text-muted-foreground">Ticket removal notices and restoration are available to authorized staff only.</p>:null;
 if(isPending)return <p className="py-3 text-sm text-muted-foreground">Checking ticket removal notices…</p>;
 if(error)return <p role="alert" className="py-3 text-sm text-destructive">Could not load ticket removal notices.</p>;
 if(!data||(!data.events.length&&!data.removed.length))return null;
 return <section aria-label="Ticket removal notices" className="my-5 border-y border-border py-5">
  <h2 className="flex items-center gap-2 text-lg font-semibold"><CheckCircle2 className="size-5 text-primary"/>Ticket removal confirmation</h2>
  <p role="status" className="mt-2 text-sm text-muted-foreground">{data.removed.length} tickets removed after 36 months. Restored tickets are permanently removed after 24 months, with no second restoration.</p>
  <ul className="mt-3 divide-y divide-border">{data.removed.map(t=><li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0 break-words text-sm"><p className="font-medium">{t.ticket_number} · {t.people.full_name}</p><p className="text-muted-foreground">{t.violation} · Removed {t.removed_at?.slice(0,10)}</p></div>{data.canRestore&&<Button variant="outline" size="sm" onClick={()=>setSelected(t)}><ArchiveRestore className="size-4"/>Restore ticket</Button>}</li>)}</ul>
  <details className="mt-3 text-sm"><summary className="cursor-pointer font-medium">Recent removal and restoration confirmations</summary><ul className="mt-2 space-y-2">{data.events.map(e=><li key={e.id}>{e.ticket_number} · {e.event_type==='removed'?'Removed after 36 months':e.event_type==='restored'?'Restored once':'Permanently removed — cannot be restored'} · {e.occurred_at.slice(0,10)}</li>)}</ul></details>
  {selected&&<Modal open title="Restore ticket once?" onClose={()=>{if(!busy)setSelected(null);}}><p className="text-sm">Restore {selected.ticket_number} to its person’s profile? Saved payments and assignment will be retained. After 24 months from today it will be permanently removed and cannot be restored again.</p><div className="mt-5 flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={()=>setSelected(null)}>Cancel</Button><Button disabled={busy} onClick={async()=>{setBusy(true);try{await restore({data:{ticketId:selected.id}});await Promise.all(['ticket-retention','traffic-tickets','incidents','record-changes'].map(key=>qc.invalidateQueries({queryKey:[key]})));toast.success('Ticket restored once; permanent removal follows after 24 months');setSelected(null);}catch(err){toast.error(err instanceof Error?err.message:'Could not restore ticket');}finally{setBusy(false);}}}>{busy?'Restoring…':'Confirm restoration'}</Button></div></Modal>}
 </section>;
}
