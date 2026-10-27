import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/app-header";
import { PersonPhoto } from "@/components/person-photo";
import { wantedClass, wantedLabel } from "@/lib/wanted";
import { WANTED_CATEGORIES } from "@/lib/wanted-posters";
import {
  deleteWantedPoster,
  listWantedPosters,
  markWantedPosterVerified,
  saveWantedPoster,
  setWantedPosterPublic,
  setWantedPosterStatus,
} from "@/lib/wanted.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/wanted-posters")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Wanted posters — SNID Registry" },
      { name: "description", content: "Create, publish and manage public wanted persons notices." },
      { property: "og:title", content: "Wanted posters — SNID Registry" },
      { property: "og:description", content: "Create, publish and manage public wanted persons notices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WantedPostersAdminPage,
});

type PosterRow = {
  id: string;
  person_id: string;
  poster_number: string;
  category: string;
  issuing_department: string;
  summary: string;
  status: string;
  is_public: boolean;
  published_at: string | null;
  last_verified_at: string | null;
  people: { full_name: string | null; city: string | null; photo_path: string | null; wanted_level: number | null } | null;
};

type PersonOption = { id: string; full_name: string; city: string | null };

const emptyForm = { id: "", person_id: "", category: "Wanted person", issuing_department: "Somali Police Force", summary: "" };

function WantedPostersAdminPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState(emptyForm);
  const [personQuery, setPersonQuery] = useState("");
  const [personName, setPersonName] = useState("");
  const [busy, setBusy] = useState(false);

  const listFn = useServerFn(listWantedPosters);
  const saveFn = useServerFn(saveWantedPoster);
  const statusFn = useServerFn(setWantedPosterStatus);
  const publicFn = useServerFn(setWantedPosterPublic);
  const verifyFn = useServerFn(markWantedPosterVerified);
  const deleteFn = useServerFn(deleteWantedPoster);

  const { data: posters, isPending } = useQuery({
    queryKey: ["wanted-posters-admin"],
    queryFn: () => listFn() as Promise<PosterRow[]>,
  });

  const { data: people } = useQuery({
    queryKey: ["wanted-poster-people"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("people")
        .select("id, full_name, city")
        .order("full_name")
        .limit(1000);
      if (error) throw error;
      return (data ?? []) as PersonOption[];
    },
  });

  const personMatches = useMemo(() => {
    const term = personQuery.trim().toLowerCase();
    if (!term) return [];
    return (people ?? []).filter((p) => p.full_name.toLowerCase().includes(term)).slice(0, 8);
  }, [people, personQuery]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["wanted-posters-admin"] });

  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(message);
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  const submit = () =>
    run(async () => {
      const base = {
        person_id: form.person_id,
        category: form.category,
        issuing_department: form.issuing_department,
        summary: form.summary,
      };
      await saveFn({ data: form.id ? { ...base, id: form.id } : base });
      setForm(emptyForm);
      setPersonQuery("");
      setPersonName("");
    }, form.id ? "Poster updated" : "Poster created as draft");

  const edit = (poster: PosterRow) => {
    setForm({
      id: poster.id,
      person_id: poster.person_id,
      category: poster.category,
      issuing_department: poster.issuing_department,
      summary: poster.summary,
    });
    setPersonName(poster.people?.full_name ?? "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const inputCls =
    "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring";

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="page-shell py-8">
        <h1 className="text-2xl font-bold tracking-tight">Wanted posters</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Create and publish official wanted notices. Only published, publicly enabled notices appear
          in the <Link to="/wanted" className="font-medium text-primary hover:underline">public wanted persons search</Link>.
          Cancelling or disabling a notice removes it from public view immediately.
        </p>

        <section className="mt-8 rounded-xl border border-border bg-card p-5">
          <h2 className="text-lg font-semibold">{form.id ? "Edit poster" : "New poster"}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:col-span-2">
              Person
              {form.id ? (
                <p className="mt-1 text-sm font-medium normal-case text-foreground">{personName || "Selected person"}</p>
              ) : (
                <>
                  <input
                    value={personQuery}
                    onChange={(e) => {
                      setPersonQuery(e.target.value);
                      setForm((f) => ({ ...f, person_id: "" }));
                    }}
                    placeholder="Search person by name…"
                    className={`${inputCls} mt-1`}
                  />
                  {personMatches.length > 0 && !form.person_id && (
                    <ul className="mt-1 divide-y divide-border rounded-lg border border-border bg-background">
                      {personMatches.map((p) => (
                        <li key={p.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setForm((f) => ({ ...f, person_id: p.id }));
                              setPersonQuery(p.full_name);
                            }}
                            className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-secondary"
                          >
                            <span className="font-medium">{p.full_name}</span>
                            <span className="text-xs text-muted-foreground">{p.city || "—"}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </label>
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Notice category
              <select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} className={`${inputCls} mt-1`}>
                {WANTED_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Issuing department
              <input value={form.issuing_department} onChange={(e) => setForm((f) => ({ ...f, issuing_department: e.target.value }))} className={`${inputCls} mt-1`} />
            </label>
            <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:col-span-2">
              Public notice details
              <textarea
                value={form.summary}
                onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
                rows={4}
                placeholder="Publicly approved details only — no private contact information or restricted case details."
                className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </label>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy || !form.person_id || !form.summary.trim()}
              onClick={submit}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {form.id ? "Save changes" : "Create draft poster"}
            </button>
            {form.id && (
              <button
                type="button"
                onClick={() => {
                  setForm(emptyForm);
                  setPersonQuery("");
                  setPersonName("");
                }}
                className="rounded-lg border border-input px-4 py-2 text-sm font-semibold transition-colors hover:bg-secondary"
              >
                Cancel edit
              </button>
            )}
          </div>
        </section>

        <section className="mt-8">
          <h2 className="text-lg font-semibold">All posters <span className="text-sm font-normal text-muted-foreground">({posters?.length ?? 0})</span></h2>
          {isPending ? (
            <p className="mt-4 text-sm text-muted-foreground">Loading posters…</p>
          ) : !posters?.length ? (
            <p className="mt-4 text-sm text-muted-foreground">No wanted posters yet.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {posters.map((poster) => (
                <li key={poster.id} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-4">
                    <PersonPhoto path={poster.people?.photo_path ?? null} name={poster.people?.full_name ?? "Unknown"} size="sm" wantedLevel={poster.people?.wanted_level ?? null} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{poster.people?.full_name ?? "Unknown person"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {poster.poster_number} · {poster.category} · {poster.issuing_department}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Last verified: {poster.last_verified_at ? new Date(poster.last_verified_at).toLocaleDateString() : "never"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${poster.status === "published" ? "border-green-600/40 text-green-700" : poster.status === "cancelled" ? "border-destructive/40 text-destructive" : "border-border text-muted-foreground"}`}>
                        {poster.status.toUpperCase()}
                      </span>
                      {poster.status === "published" && !poster.is_public && (
                        <span className="rounded-md border border-border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">HIDDEN</span>
                      )}
                      <span title={wantedLabel(poster.people?.wanted_level)} className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${wantedClass(poster.people?.wanted_level)}`}>
                        {wantedLabel(poster.people?.wanted_level)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={() => edit(poster)} className="rounded-md border border-input px-3 py-1.5 text-xs font-semibold hover:bg-secondary">Edit</button>
                    {poster.status !== "published" ? (
                      <button type="button" disabled={busy} onClick={() => run(() => statusFn({ data: { id: poster.id, status: "published" } }), "Poster published")} className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90">Publish</button>
                    ) : (
                      <>
                        <button type="button" disabled={busy} onClick={() => run(() => statusFn({ data: { id: poster.id, status: "cancelled" } }), "Poster cancelled and removed from public search")} className="rounded-md border border-destructive/40 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10">Cancel notice</button>
                        <button type="button" disabled={busy} onClick={() => run(() => publicFn({ data: { id: poster.id, is_public: !poster.is_public } }), poster.is_public ? "Poster hidden from public" : "Poster visible to public")} className="rounded-md border border-input px-3 py-1.5 text-xs font-semibold hover:bg-secondary">
                          {poster.is_public ? "Disable public access" : "Enable public access"}
                        </button>
                        <button type="button" disabled={busy} onClick={() => run(() => verifyFn({ data: { id: poster.id } }), "Marked as verified today")} className="rounded-md border border-input px-3 py-1.5 text-xs font-semibold hover:bg-secondary">Mark verified</button>
                        <Link to="/wanted/$posterId" params={{ posterId: poster.id }} className="rounded-md border border-input px-3 py-1.5 text-xs font-semibold hover:bg-secondary">View public poster</Link>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Delete poster ${poster.poster_number}? This cannot be undone.`)) {
                          void run(() => deleteFn({ data: { id: poster.id } }), "Poster deleted");
                        }
                      }}
                      className="rounded-md border border-destructive/40 px-3 py-1.5 text-xs font-semibold text-destructive hover:bg-destructive/10"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
