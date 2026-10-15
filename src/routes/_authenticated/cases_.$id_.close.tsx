import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { getCase, closeCase, CLOSURE_REASONS } from "@/lib/cases.functions";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/cases_/$id_/close")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["case", params.id],
      queryFn: () => getCase({ data: { id: params.id } }),
    }),
  head: () => ({
    meta: [
      { title: "Close Case — People Registry" },
      { name: "description", content: "Mark a criminal case closed with a reason and date." },
      { property: "og:title", content: "Close Case — People Registry" },
      { property: "og:description", content: "Mark a criminal case closed with a reason and date." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: () => <div className="page-shell text-sm text-destructive">Could not load this case.</div>,
  component: CloseCasePage,
});

function CloseCasePage() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const fetchCase = useServerFn(getCase);
  const close = useServerFn(closeCase);
  const { data } = useSuspenseQuery({ queryKey: ["case", id], queryFn: () => fetchCase({ data: { id } }) });
  const [form, setForm] = useState({ reason: "", other: "", closed_at: new Date().toISOString().slice(0, 10), notes: "" });
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const reason = form.reason === "Other" ? form.other : form.reason;
      await close({ data: { id, reason, closed_at: form.closed_at, notes: form.notes } });
      await qc.invalidateQueries({ queryKey: ["case", id] });
      await qc.invalidateQueries({ queryKey: ["cases"] });
      await qc.invalidateQueries({ queryKey: ["person", data.record.person_id] });
      toast.success("Case closed");
      navigate({ to: "/cases/$id", params: { id } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not close the case");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="page-shell max-w-xl flex-1">
        <Link to="/cases/$id" params={{ id }} className="text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Back to case
        </Link>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Close case</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {data.record.offense}
          {data.record.case_number ? ` · Case ${data.record.case_number}` : ""}
          {data.person ? ` · ${data.person.full_name}` : ""}
        </p>
        {data.record.closed_at ? (
          <p className="mt-6 rounded-xl border border-border bg-card p-4 text-sm">
            This case was already closed on {data.record.closed_at}.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4 rounded-xl border border-border bg-card p-5">
            <div>
              <label className="field-label" htmlFor="cl-reason">Reason *</label>
              <select id="cl-reason" required className="field-input" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}>
                <option value="">Choose a reason…</option>
                {CLOSURE_REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </div>
            {form.reason === "Other" && (
              <div>
                <label className="field-label" htmlFor="cl-other">Describe the reason *</label>
                <input id="cl-other" required className="field-input" value={form.other} onChange={(e) => setForm({ ...form, other: e.target.value })} />
              </div>
            )}
            <div>
              <label className="field-label" htmlFor="cl-date">Closure date *</label>
              <input id="cl-date" type="date" required className="field-input" value={form.closed_at} onChange={(e) => setForm({ ...form, closed_at: e.target.value })} />
            </div>
            <div>
              <label className="field-label" htmlFor="cl-notes">Notes</label>
              <textarea id="cl-notes" className="field-input min-h-24" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
            <Button type="submit" variant="destructive" disabled={busy}>
              {busy ? "Closing…" : "Mark case closed"}
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
