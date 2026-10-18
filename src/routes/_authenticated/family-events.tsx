import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listFamilyEvents } from "@/lib/cases.functions";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";
import { PersonForm } from "@/components/person-form";
import { useState } from "react";
import { getPerson, type PersonRow } from "@/lib/people.functions";
import { toast } from "sonner";
import { Modal } from "@/components/ui-bits";
import { listPeopleOptions } from "@/lib/people.functions";
import { useQuery } from "@tanstack/react-query";

type Search = { type?: string | undefined };

export const Route = createFileRoute("/_authenticated/family-events")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    type: typeof s["type"] === "string" && s["type"] ? s["type"] : undefined,
  }),
  loaderDeps: ({ search }) => ({ type: search.type ?? "" }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["family-events", deps.type],
      queryFn: () => listFamilyEvents({ data: { type: deps.type } }),
    }),
  head: () => ({
    meta: [
      { title: "Family Events — People Registry" },
      { name: "description", content: "Births, marriages and deaths across the registry, linked to family members." },
      { property: "og:title", content: "Family Events — People Registry" },
      { property: "og:description", content: "Births, marriages and deaths across the registry, linked to family members." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FamilyEventsPage,
});

const TYPES = ["Birth", "Marriage", "Death"];

function FamilyEventsPage() {
  const { type = "" } = Route.useSearch();
  const navigate = useNavigate({ from: "/family-events" });
  const fetchEvents = useServerFn(listFamilyEvents);
  const fetchPerson = useServerFn(getPerson);
  const [editingPerson, setEditingPerson] = useState<PersonRow | null>(null);
  const [adding, setAdding] = useState(false);
  const [personId, setPersonId] = useState("");
  const loadPeople = useServerFn(listPeopleOptions);
  const { data: people = [] } = useQuery({ queryKey: ["people-options"], queryFn: () => loadPeople(), enabled: adding });
  async function edit(id: string) { try { const result = await fetchPerson({ data: { id } }); setEditingPerson(result.person); setAdding(false); } catch (err) { toast.error(err instanceof Error ? err.message : "Could not open person"); } }
  const { data: events } = useSuspenseQuery({
    queryKey: ["family-events", type],
    queryFn: () => fetchEvents({ data: { type } }),
  });

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="page-shell flex-1">
        <h1 className="text-2xl font-bold tracking-tight">Family events</h1>
        <div className="mt-4"><Button onClick={() => setAdding(true)}>+ Add marriage / family relationship</Button></div>
        <p className="mt-1 text-sm text-muted-foreground">
          Births and deaths come from each person's dates; marriages come from spouse links.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          {["", ...TYPES].map((t) => (
            <button
              key={t || "all"}
              onClick={() => navigate({ search: { type: t || undefined } })}
              className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                type === t ? "border-primary bg-primary text-primary-foreground" : "border-input bg-card hover:bg-secondary"
              }`}
            >
              {t ? `${t}s` : "All"}
            </button>
          ))}
        </div>
        <div className="mt-6 overflow-hidden rounded-xl border border-border bg-card">
          {events.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">No events found.</p>
          ) : (
            <ul className="divide-y divide-border">
              {events.map((e) => (
                <li key={e.key} className="grid gap-2 px-4 py-3 text-sm sm:grid-cols-[110px_100px_1fr]">
                  <span className="text-muted-foreground">{e.date ?? "Date unknown"}</span>
                  <span>
                    <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">{e.type}</span>
                  </span>
                  <div>
                    <p className="font-medium">
                      {e.people.map((p, i) => (
                        <span key={p.id}>
                          {i > 0 && " & "}
                          <Link to="/people/$id" params={{ id: p.id }} className="hover:underline">
                            {p.full_name}
                          </Link>
                        </span>
                      ))}
                    </p>
                    {e.people[0] && <Button variant="outline" onClick={() => { const first = e.people[0]; if (first) void edit(first.id); }}>Edit {e.type === "Marriage" ? "marriage" : "person"}</Button>}
                    {e.relatives.length > 0 && (
                      <p className="text-xs text-muted-foreground">
                        {e.relatives.map((r, i) => (
                          <span key={r.id}>
                            {i > 0 && ", "}
                            <span className="capitalize">{r.relationship}</span>:{" "}
                            <Link to="/people/$id" params={{ id: r.id }} className="hover:underline">
                              {r.full_name}
                            </Link>
                          </span>
                        ))}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
      <Modal open={adding} title="Select person" onClose={() => setAdding(false)}><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (personId) void edit(personId); }}><label className="field-label" htmlFor="marriage-person">Person</label><select id="marriage-person" className="field-input" required value={personId} onChange={(e) => setPersonId(e.target.value)}><option value="">Select person</option>{people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</select><Button type="submit" disabled={!personId}>Continue</Button></form></Modal>
      <PersonForm open={editingPerson !== null} person={editingPerson} onClose={() => setEditingPerson(null)} />
    </div>
  );
}
