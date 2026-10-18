import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CarFront, ShieldCheck } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RenewalIdentityFields } from "@/components/renewal-identity-fields";
import { RenewalReceipt } from "@/components/renewal-receipt";
import { renewalReceiptSchema, type RenewalReceiptData } from "@/lib/renewal-receipt";
import { assessRenewalEligibility, canContinueRenewal, identityVerificationSchema, nextRenewalStep, renewalConfirmationSchema, renewalTotalCents, RENEWAL_FEES_CENTS, RENEWALS_UP_TO_DATE_MESSAGE, type RenewalItem, type RenewalExpiry, type RenewalStep } from "@/lib/renewal-submission";
import { verifyRenewalPerson, verifyRenewalConfirmation } from "@/lib/renewal-submission.functions";

export const Route = createFileRoute("/renewals")({
  head: () => ({ meta: [
    { title: "NIRA, License & Plate Renewals — SNID Registry" },
    { name: "description", content: "Verify your identity, select eligible renewals, review your total and confirm your selection before entering a payment code." },
    { property: "og:title", content: "NIRA, License & Plate Renewals — SNID Registry" },
    { property: "og:description", content: "Verify identity, choose eligible renewals, confirm your selection and total, then enter a payment confirmation code." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: RenewalPage,
});
const options = [['plate', 'Plate number'], ['license', 'Driver’s License'], ['nira', 'ID number (NIRA)']] as const;
function RenewalPage() {
  const verifyPerson = useServerFn(verifyRenewalPerson);
  const verifyCode = useServerFn(verifyRenewalConfirmation);
  const [documentType, setDocumentType] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [verification, setVerification] = useState<{ token: string; eligibleItems: RenewalItem[]; expiries: RenewalExpiry[] } | null>(null);
  const [items, setItems] = useState<RenewalItem[]>([]);
  const [step, setStep] = useState<RenewalStep>("identity");
  const [codeError, setCodeError] = useState("");
  const [codeMessage, setCodeMessage] = useState("");
  const [receipt, setReceipt] = useState<RenewalReceiptData | null>(null);
  const assessment = verification ? assessRenewalEligibility(verification.expiries) : null;
  const eligibleItems = (assessment?.eligibleItems ?? []).filter((item) => verification?.eligibleItems.includes(item));
  const canContinue = canContinueRenewal(Boolean(verification), items, eligibleItems);
  async function onVerifyPerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(""); setVerification(null); setItems([]); setStep("identity");
    const parsed = identityVerificationSchema.safeParse({ ...Object.fromEntries(new FormData(event.currentTarget)), documentType });
    if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]))); return; }
    setErrors({}); setPending(true);
    try {
      const result = await verifyPerson({ data: parsed.data });
      if (result.status === "verified" && result.verificationToken) {
        setVerification({ token: result.verificationToken, eligibleItems: result.eligibleItems, expiries: result.expiries }); setStep("selection");
      } else if (result.status === "unavailable") { setMessage(result.message); }
      else { setMessage("Identity verification could not be completed. Renewal selection remains locked."); }
    } catch { setMessage("Identity verification could not be completed. Renewal selection remains locked."); }
    finally { setPending(false); }
  }
  async function onVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setCodeMessage("");
    if (!canContinue || step !== "confirmation" || !verification) return;
    const parsed = renewalConfirmationSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) { setCodeError(parsed.error.issues[0]?.message ?? "Enter your payment confirmation code"); return; }
    setCodeError(""); setPending(true);
    try {
      const result = await verifyCode({ data: { ...parsed.data, verificationToken: verification.token, items } });
      if (result.status === "completed") {
        const confirmed = renewalReceiptSchema.safeParse(result.receipt);
        if (confirmed.success) { setReceipt(confirmed.data); setVerification(null); setItems([]); }
        else setCodeMessage("The renewal confirmation could not be validated. Please contact the renewal office.");
      } else setCodeMessage(result.message);
    }
    catch { setCodeMessage("Your confirmation code could not be verified. No renewal has been completed."); }
    finally { setPending(false); }
  }
  return <div className="min-h-screen bg-background"><AppHeader /><main className="page-shell py-10 sm:py-14">
    {receipt ? <RenewalReceipt receipt={receipt} /> : <><CarFront className="h-9 w-9 text-primary" aria-hidden="true" /><h1 className="mt-4 text-3xl font-bold">Renewals</h1>
    <nav aria-label="Public services" className="mt-5 flex flex-wrap gap-3"><Button asChild variant="outline"><Link to="/identity-verification"><ShieldCheck />Identity Verification</Link></Button><Button asChild variant="secondary"><Link to="/renewals">Renewals</Link></Button></nav>
    <ol aria-label="Renewal steps" className="mt-8 flex flex-wrap gap-x-8 gap-y-3 border-b border-border pb-5 text-sm">
      {([['identity', '1. Verify person'], ['selection', '2. Select renewals'], ['review', '3. Confirm selection'], ['confirmation', '4. Payment code']] as const).map(([value, label]) => <li key={value} aria-current={step === value ? "step" : undefined} className={step === value ? "font-semibold text-primary" : "text-muted-foreground"}>{label}</li>)}
    </ol>
    <p role="status" className="mt-6 max-w-2xl border-l-2 border-renewal bg-secondary p-4 text-sm text-muted-foreground">Identity verification, payment confirmation and authorized renewal services are not connected. Renewals are currently unavailable.</p>
    <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(240px,0.6fr)]"><div className="max-w-lg space-y-10">
      {step === "identity" && <section aria-labelledby="identity-title"><h2 id="identity-title" className="mb-5 text-lg font-semibold">Verify person</h2><form onSubmit={onVerifyPerson} noValidate className="space-y-6">
        <RenewalIdentityFields prefix="renewal" errors={errors} documentType={documentType} onDocumentTypeChange={setDocumentType} />
        <Button type="submit" disabled={pending}><ShieldCheck />{pending ? "Verifying…" : "Verify person"}</Button>
        {message && <p role="alert" className="border-l-2 border-destructive p-4 text-sm text-destructive">{message}</p>}
      </form></section>}
      {assessment?.allUpToDate && <p role="status" className="border-l-2 border-primary bg-secondary p-4 text-sm">{RENEWALS_UP_TO_DATE_MESSAGE}</p>}
      {assessment?.hasExpired && <p role="status" className="border-l-2 border-destructive p-4 text-sm text-destructive">Some information has already expired. Please contact the renewal office for assistance.</p>}
      {assessment?.hasUnknown && <p role="status" className="border-l-2 border-renewal p-4 text-sm">Some expiry dates could not be confirmed. Please contact the renewal office before continuing.</p>}
      {(step === "identity" || step === "selection") && !assessment?.allUpToDate && <section aria-labelledby="selection-title"><h2 id="selection-title" className="mb-4 text-lg font-semibold">Select renewals</h2>
        <fieldset disabled={!verification} className="space-y-4" aria-label="Renewal options">
          {options.filter(([item]) => !verification || eligibleItems.includes(item)).map(([item, label]) => <div key={item} className="flex items-center gap-3 border-b border-border py-3"><Checkbox id={`renewal-${item}`} checked={items.includes(item)} disabled={!eligibleItems.includes(item)} onCheckedChange={(checked) => { setItems((current) => checked === true ? [...new Set([...current, item])] : current.filter((value) => value !== item)); }} /><Label htmlFor={`renewal-${item}`} className="flex-1">{label}</Label><span className="text-sm font-semibold">${RENEWAL_FEES_CENTS[item] / 100}</span></div>)}
        </fieldset>
        <div className="mt-5 flex justify-between gap-4 text-sm font-semibold"><span>Total (USD)</span><span>${renewalTotalCents(items) / 100}</span></div>
        <Button className="mt-5" disabled={!canContinue} onClick={() => setStep(nextRenewalStep(step, Boolean(verification), items, eligibleItems))}>Next<ArrowRight /></Button>
      </section>}
      {step === "review" && verification && <section aria-labelledby="review-title"><h2 id="review-title" className="text-lg font-semibold">Confirm renewal selection</h2>
        <dl className="my-5 divide-y divide-border">{options.filter(([item]) => items.includes(item)).map(([item, label]) => <div key={item} className="flex justify-between gap-3 py-3 text-sm"><dt>{label}</dt><dd>${RENEWAL_FEES_CENTS[item] / 100}</dd></div>)}<div className="flex justify-between py-3 font-semibold"><dt>Total (USD)</dt><dd>${renewalTotalCents(items) / 100}</dd></div></dl>
        <div className="flex flex-wrap gap-3"><Button type="button" variant="outline" onClick={() => setStep("selection")}><ArrowLeft />Change selection</Button><Button type="button" disabled={!canContinue} onClick={() => setStep(nextRenewalStep(step, Boolean(verification), items, eligibleItems))}><ShieldCheck />Confirm selection<ArrowRight /></Button></div>
      </section>}
      {step === "confirmation" && verification && <section aria-labelledby="confirmation-title"><h2 id="confirmation-title" className="text-lg font-semibold">Confirmation code</h2>
        <dl className="my-5 divide-y divide-border">{options.filter(([item]) => items.includes(item)).map(([item, label]) => <div key={item} className="flex justify-between gap-3 py-3 text-sm"><dt>{label}</dt><dd>${RENEWAL_FEES_CENTS[item] / 100}</dd></div>)}<div className="flex justify-between py-3 font-semibold"><dt>Total (USD)</dt><dd>${renewalTotalCents(items) / 100}</dd></div></dl>
        <form onSubmit={onVerifyCode} noValidate className="space-y-4"><div className="space-y-2"><Label htmlFor="renewal-confirmationCode">Payment confirmation code</Label><Input id="renewal-confirmationCode" name="confirmationCode" maxLength={128} required autoComplete="off" aria-invalid={Boolean(codeError)} />{codeError && <p role="alert" className="text-sm text-destructive">{codeError}</p>}</div><div className="flex flex-wrap gap-3"><Button type="button" variant="outline" disabled={pending} onClick={() => { setStep("review"); setCodeMessage(""); setCodeError(""); }}><ArrowLeft />Back</Button><Button type="submit" disabled={pending || !canContinue}><ShieldCheck />{pending ? "Verifying…" : "Verify payment code"}</Button></div>{codeMessage && <p role="alert" className="border-l-2 border-destructive p-4 text-sm text-destructive">{codeMessage}</p>}</form>
      </section>}
    </div><aside className="border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0" aria-label="Renewal fees"><h2 className="text-lg font-semibold">Renewal fees</h2><p className="mt-1 text-sm text-muted-foreground">USD</p><dl className="mt-4 divide-y divide-border">{options.map(([item, label]) => <div key={item} className="flex justify-between gap-3 py-3 text-sm"><dt>{label}</dt><dd className="font-semibold">${RENEWAL_FEES_CENTS[item] / 100}</dd></div>)}</dl><p className="mt-6 text-sm text-muted-foreground">No payment is due while the renewal service is unavailable.</p></aside></div>
    </>}
  </main></div>;
}
