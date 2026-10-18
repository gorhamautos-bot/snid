import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { RenewalIdentityFields } from "@/components/renewal-identity-fields";
import { identityVerificationSchema } from "@/lib/renewal-submission";
import { submitIdentityVerification } from "@/lib/renewal-submission.functions";

export const Route = createFileRoute("/identity-verification")({
  head: () => ({ meta: [
    { title: "Identity Verification — SNID Registry" },
    { name: "description", content: "Submit Driver’s License or State ID details for authorized identity verification." },
    { property: "og:title", content: "Identity Verification — SNID Registry" },
    { property: "og:description", content: "Secure identity verification, separate from official plate renewals." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: IdentityVerificationPage,
});
function IdentityVerificationPage() {
  const submit = useServerFn(submitIdentityVerification);
  const [documentType, setDocumentType] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage("");
    const parsed = identityVerificationSchema.safeParse({ ...Object.fromEntries(new FormData(event.currentTarget)), documentType });
    if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message]))); return; }
    setErrors({}); setPending(true);
    try { const result = await submit({ data: parsed.data }); setMessage(result.message); }
    catch { setMessage("Verification could not be completed. Your identity has not been verified. Please try again later."); }
    finally { setPending(false); }
  }
  return <div className="min-h-screen bg-background"><AppHeader />
    <main className="page-shell py-10 sm:py-14"><div className="max-w-2xl">
      <ShieldCheck className="h-9 w-9 text-primary" aria-hidden="true" />
      <h1 className="mt-4 text-3xl font-bold">Identity Verification</h1>
      <nav aria-label="Public services" className="mt-5 flex flex-wrap gap-3"><Button asChild variant="secondary"><Link to="/identity-verification">Identity Verification</Link></Button><Button asChild variant="outline"><Link to="/renewals">Renew Existing Plate <ArrowRight /></Link></Button></nav>
      <p role="status" className="mt-6 border-l-2 border-renewal bg-secondary p-4 text-sm text-muted-foreground">Authorized verification service not connected. Verification is currently unavailable.</p>
      <form onSubmit={onSubmit} noValidate className="mt-8 max-w-lg space-y-6">
        <RenewalIdentityFields prefix="identity" errors={errors} documentType={documentType} onDocumentTypeChange={setDocumentType} />
        <Button type="submit" disabled={pending} className="w-full sm:w-auto"><ShieldCheck />{pending ? "Checking availability…" : "Submit for verification"}</Button>
        {message && <p role="alert" className="border-l-2 border-destructive p-4 text-sm text-destructive">{message}</p>}
      </form>
    </div></main>
  </div>;
}
