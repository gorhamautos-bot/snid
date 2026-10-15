import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { addCourt, deleteCourt, listCourts } from "@/lib/courts.functions";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";

export const courtsQuery = () => queryOptions({ queryKey: ["courts"], queryFn: () => listCourts() });

export const Route = createFileRoute("/_authenticated/courts")({
  head: () => ({
    meta: [
      { title: "Courts — People Registry" },
      { name: "description", content: "Court list with jurisdictions and case number prefixes used to validate records." },
      { property: "og:title", content: "Courts — People Registry" },
      { property: "og:description", content: "Court list used to validate case numbers and jurisdictions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(courtsQuery()),
  component: CourtsPage,
});

function CourtsPage() {
  const { data: courts } = useSuspenseQuery(courtsQuery());
  const qc = useQueryClient();
  const add = useServerFn(addCourt);
  const del = useServerFn(deleteCourt);
  const [form, setForm] = useState({ name: "", jurisdiction: "", case_prefix: "" });
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await add({ data: form });
      setForm({ name: "", jurisdiction: "", case_prefix: "" });
      await qc.invalidateQueries({ queryKey: ["courts"] });
      toast.success("Court added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add court");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="page-shell py-8">
        <h1 className="text-2xl font-bold tracking-tight">Courts</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Criminal records must pick a court from this list, and their case number must start with that court's prefix.
        </p>
        <form onSubmit={submit} className="mt-6 grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-4 sm:items-end">
          <div>
            <label className="field-label" htmlFor="ct-name">Court name</label>
            <input id="ct-name" required className="field-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="field-label" htmlFor="ct-jur">Jurisdiction</label>
            <input id="ct-jur" required className="field-input" value={form.jurisdiction} onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })} />
          </div>
          <div>
            <label className="field-label" htmlFor="ct-prefix">Case number prefix</label>
            <input id="ct-prefix" required placeholder="e.g. MOG-" className="field-input" value={form.case_prefix} onChange={(e) => setForm({ ...form, case_prefix: e.target.value })} />
          </div>
          <Button type="submit" disabled={busy}>{busy ? "Adding…" : "Add court"}</Button>
        </form>
        <div className="mt-6 overflow-x-auto rounded-xl border border-border bg-card">
          {courts.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">No courts yet. Add one above.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Court</th>
                  <th className="px-4 py-3 font-semibold">Jurisdiction</th>
                  <th className="px-4 py-3 font-semibold">Case prefix</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {courts.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-medium">{c.name}</td>
                    <td className="px-4 py-3">{c.jurisdiction}</td>
                    <td className="px-4 py-3 font-mono text-xs">{c.case_prefix}</td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="outline"
                        onClick={async () => {
                          await del({ data: { id: c.id } });
                          await qc.invalidateQueries({ queryKey: ["courts"] });
                        }}
                      >
                        Remove
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}
