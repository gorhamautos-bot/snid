import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ScanLine, Save, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { getPerson } from "@/lib/people.functions";
import { savePersonIdentification } from "@/lib/person-identification.functions";
import { personIdentificationInputSchema } from "@/lib/person-identification-input";
import { identificationExpiryFromIssued, type IdentificationType } from "@/lib/identification";
import { personRefreshKeys } from "@/lib/editing-location";
import { PersonLookupForm } from "@/components/person-lookup";
import { IdentificationScanDialog } from "@/components/identification-scan-dialog";
import { IdentificationExpiry } from "@/components/identification-expiry";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function PersonIdentificationForm({ onClose }: { onClose: () => void }) {
  const [personId, setPersonId] = useState("");
  const [type, setType] = useState<IdentificationType | "">("");
  const [drafts, setDrafts] = useState<Partial<Record<IdentificationType, { number: string; issued: string }>>>({});
  const [scanOpen, setScanOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useServerFn(getPerson);
  const save = useServerFn(savePersonIdentification);
  const queryClient = useQueryClient();
  const { data, isPending, error: loadError } = useQuery({ queryKey: ["person", personId], queryFn: () => load({ data: { id: personId } }), enabled: Boolean(personId) });
  const person = data?.person;
  const saved = type === "nira" ? { number: person?.national_id ?? "", issued: person?.national_id_issued_date ?? "" } : { number: person?.driver_license_number ?? "", issued: person?.driver_license_issued_date ?? "" };
  const values = type ? drafts[type] ?? saved : { number: "", issued: "" };
  const expiry = type ? identificationExpiryFromIssued(values.issued, type) : null;
  const change = (field: "number" | "issued", value: string) => { if (type) setDrafts((current) => ({ ...current, [type]: { ...values, [field]: value } })); };
  return <>
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-lg">
        <DialogHeader><DialogTitle>Record identification</DialogTitle><DialogDescription>{person?.full_name ?? "Select person"}</DialogDescription></DialogHeader>
        {!personId ? <PersonLookupForm onSelect={(id) => { setPersonId(id); setDrafts({}); setType(""); }} /> : isPending ? <p role="status">Loading person…</p> : loadError ? <p role="alert" className="text-destructive">Could not load this person.</p> : person && <form className="space-y-4" onSubmit={async (event) => {
          event.preventDefault(); setError("");
          const parsed = personIdentificationInputSchema.safeParse({ id: personId, type, number: values.number, issued: values.issued });
          if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check identification details"); return; }
          setBusy(true);
          try {
            await save({ data: parsed.data });
            await Promise.all(personRefreshKeys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
            setDrafts((current) => { const next = { ...current }; if (type) delete next[type]; return next; });
            toast.success("Identification saved");
          } catch (err) { setError(err instanceof Error ? err.message : "Could not save identification"); }
          finally { setBusy(false); }
        }}>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => { setPersonId(""); setType(""); }}><ArrowLeft className="size-4" />Change person</Button>
          <div className="space-y-1"><label htmlFor="record-id-type" className="text-sm font-medium">Identification type</label><select id="record-id-type" required disabled={busy} className="field-input" value={type} onChange={(event) => setType(event.target.value as IdentificationType | "")}><option value="">Select identification type</option><option value="nira">ID Number (NIRA)</option><option value="license">Driver License</option></select></div>
          <Button type="button" variant="outline" disabled={busy} onClick={() => setScanOpen(true)}><ScanLine className="size-4" />Scan identification</Button>
          {type && <>
            <div className="space-y-1"><label htmlFor="record-id-number" className="text-sm font-medium">{type === "nira" ? "ID Number (NIRA)" : "Driver License Number"}</label><Input id="record-id-number" required maxLength={80} disabled={busy} autoComplete="off" value={values.number} onChange={(event) => change("number", event.target.value)} /></div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><label htmlFor="record-id-issued" className="text-sm font-medium">Issued date</label><Input id="record-id-issued" type="date" disabled={busy} value={values.issued} onChange={(event) => change("issued", event.target.value)} /></div><div className="space-y-1"><label htmlFor="record-id-expiry" className="text-sm font-medium">Expiry date</label><Input id="record-id-expiry" type="date" readOnly value={expiry ?? ""} /><IdentificationExpiry date={expiry} /></div></div>
          </>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy || !type}><Save className="size-4" />{busy ? "Saving…" : "Save identification"}</Button>
        </form>}
      </DialogContent>
    </Dialog>
    {scanOpen && <IdentificationScanDialog mode="fill" onClose={() => setScanOpen(false)} onSearch={(field, number) => {
      const selected = field === "national_id" ? "nira" : "license";
      const issued = drafts[selected]?.issued ?? (selected === "nira" ? person?.national_id_issued_date : person?.driver_license_issued_date) ?? "";
      setType(selected); setDrafts((current) => ({ ...current, [selected]: { number, issued } })); setScanOpen(false);
    }} />}
  </>;
}