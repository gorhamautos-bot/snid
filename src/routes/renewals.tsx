import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { CarFront, ShieldCheck } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RenewalIdentityFields } from "@/components/renewal-identity-fields";
import { plateRenewalSchema, renewalConfirmationSchema, RENEWAL_FEES_CENTS } from "@/lib/renewal-submission";
import { submitPlateRenewal, verifyRenewalConfirmation } from "@/lib/renewal-submission.functions";

export const Route = createFileRoute("/renewals")({
  head: () => ({ meta: [
    { title: "Renew Existing Plate — SNID Registry" },
    { name: "description", content: "Submit an existing license plate and identification details for authorized renewal processing." },
    { property: "og:title", content: "Renew Existing Plate — SNID Registry" },
    { property: "og:description", content: "Official plate renewal requests with identity verification and clear USD renewal fees." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: PlateRenewalPage,
});
function PlateRenewalPage() {
  const submit = useServerFn(submitPlateRenewal);
  const verifyCode = useServerFn(verifyRenewalConfirmation);
  const [codeError, setCodeError] = useState("");
  const [codeMessage, setCodeMessage] = useState("");
  const [checkingCode, setCheckingCode] = useState(false);
  async function onVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setCodeMessage("");
    const parsed = renewalConfirmationSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) { setCodeError(parsed.error.issues[0]?.message ?? "Enter your payment confirmation code"); return; }
    setCodeError(""); setCheckingCode(true);
    try { const result = await verifyCode({ data: parsed.data }); setCodeMessage(result.message); }
    catch { setCodeMessage("Your payment confirmation could not be verified. The next step remains locked. Please try again later."); }
    finally { setCheckingCode(false); }
  }
  const [documentType, setDocumentType] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    const parsed = plateRenewalSchema.safeParse({ ...Object.fromEntries(new FormData(event.currentTarget)), documentType });
    if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]))); return; }
    setErrors({}); setPending(true);
    try { const result = await submit({ data: parsed.data }); setMessage(result.message); }
    catch { setMessage("Renewal could not be completed. Your plate has not been renewed and no payment was taken. Please try again later."); }
    finally { setPending(false); }
  }
  return <div className="min-h-screen bg-background"><AppHeader />
    <main className="page-shell py-10 sm:py-14">
      <CarFront className="h-9 w-9 text-primary" aria-hidden="true" />
      <h1 className="mt-4 text-3xl font-bold">Renew Existing Plate</h1>
      <nav aria-label="Public services" className="mt-5 flex flex-wrap gap-3"><Button asChild variant="outline"><Link to="/identity-verification"><ShieldCheck />Identity Verification</Link></Button><Button asChild variant="secondary"><Link to="/renewals">Renew Existing Plate</Link></Button></nav>
      <section className="mt-8 max-w-lg space-y-4" aria-labelledby="confirmation-title">
        <h2 id="confirmation-title" className="text-lg font-semibold">Payment confirmation</h2>
        <form onSubmit={onVerifyCode} noValidate className="space-y-4">
          <div className="space-y-2"><Label htmlFor="renewal-confirmationCode">Confirmation code</Label><Input id="renewal-confirmationCode" name="confirmationCode" maxLength={128} required autoComplete="off" aria-invalid={Boolean(codeError)} aria-describedby={codeError ? "confirmation-error" : undefined} />{codeError && <p id="confirmation-error" role="alert" className="text-sm text-destructive">{codeError}</p>}</div>
          <Button type="submit" disabled={checkingCode}><ShieldCheck />{checkingCode ? "Verifying…" : "Verify confirmation code"}</Button>
          {codeMessage && <p role="alert" className="border-l-2 border-destructive p-4 text-sm text-destructive">{codeMessage}</p>}
        </form>
      </section>
      <p role="status" className="mt-6 max-w-2xl border-l-2 border-renewal bg-secondary p-4 text-sm text-muted-foreground">Payment confirmation and authorized renewal services are not connected. The next step is locked.</p>
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(240px,0.6fr)]">
        <form onSubmit={onSubmit} noValidate className="max-w-lg space-y-6">
          <fieldset disabled className="space-y-6 opacity-60" aria-label="Renewal details — locked until payment confirmation">
          <div className="space-y-2"><Label htmlFor="renewal-plateNumber">Existing license plate number</Label><Input id="renewal-plateNumber" name="plateNumber" maxLength={30} required autoComplete="off" aria-invalid={Boolean(errors['plateNumber'])} aria-describedby={errors['plateNumber'] ? "plate-error" : undefined} />{errors['plateNumber'] && <p id="plate-error" className="text-sm text-destructive">{errors['plateNumber']}</p>}</div>
          <RenewalIdentityFields prefix="renewal" errors={errors} documentType={documentType} onDocumentTypeChange={setDocumentType} />
          <Button type="submit" disabled={pending} className="w-full sm:w-auto"><CarFront />{pending ? "Checking availability…" : "Submit plate renewal"}</Button>
          {message && <p role="alert" className="border-l-2 border-destructive p-4 text-sm text-destructive">{message}</p>}
          </fieldset>
        </form>
        <aside className="border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0" aria-label="Renewal fees">
          <h2 className="text-lg font-semibold">Renewal fees</h2><p className="mt-1 text-sm text-muted-foreground">USD</p>
          <dl className="mt-4 divide-y divide-border">{([['plate', 'Plate number'], ['license', 'Driver’s License'], ['nira', 'ID number (NIRA)']] as const).map(([item, label]) => <div key={item} className="flex justify-between gap-3 py-3 text-sm"><dt>{label}</dt><dd className="font-semibold">${RENEWAL_FEES_CENTS[item] / 100}</dd></div>)}</dl>
          <p className="mt-6 text-sm text-muted-foreground">No payment is due while the renewal service is unavailable.</p>
        </aside>
      </div>
    </main>
  </div>;
}
