import { Printer, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RENEWAL_FEES_CENTS } from "@/lib/renewal-submission";
import { renewalReceiptSchema, receiptTotalCents, RENEWAL_ITEM_LABELS, type RenewalReceiptData } from "@/lib/renewal-receipt";

export function RenewalReceipt({ receipt }: { receipt: RenewalReceiptData }) {
  const parsed = renewalReceiptSchema.safeParse(receipt);
  if (!parsed.success) return null;
  const data = parsed.data;
  return <section className="renewal-receipt space-y-6" aria-labelledby="receipt-title">
    <div><p className="text-sm font-semibold text-primary">SNID Registry</p><h2 id="receipt-title" className="mt-2 flex items-center gap-2 text-xl font-semibold"><ShieldCheck aria-hidden="true" />Payment and renewal successful</h2></div>
    <dl className="space-y-3 text-sm">
      <div><dt className="text-muted-foreground">Name</dt><dd className="break-words font-medium">{[data.firstName, data.middleInitial ? `${data.middleInitial}.` : "", data.lastName].filter(Boolean).join(" ")}</dd></div>
      <div><dt className="text-muted-foreground">Date of birth</dt><dd>{data.dateOfBirth}</dd></div>
      <div><dt className="text-muted-foreground">Confirmed on</dt><dd>{data.completedOn}</dd></div>
    </dl>
    <dl className="divide-y divide-border">{data.items.map(({ item, lastFour, expiresOn }) => <div key={item} className="flex justify-between gap-4 py-4 text-sm"><dt className="min-w-0"><span className="block font-semibold">{RENEWAL_ITEM_LABELS[item]} · ending {lastFour}</span><span className="mt-1 block text-muted-foreground">Renewed · Expires {expiresOn}</span></dt><dd className="shrink-0">${(RENEWAL_FEES_CENTS[item] / 100).toFixed(2)}</dd></div>)}<div className="flex justify-between gap-4 py-4 font-semibold"><dt>Paid (USD)</dt><dd>${(receiptTotalCents(data) / 100).toFixed(2)}</dd></div></dl>
    <Button type="button" className="print:hidden" onClick={() => window.print()}><Printer />Print confirmation</Button>
  </section>;
}