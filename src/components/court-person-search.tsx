import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listPeople } from "@/lib/people.functions";
import { Button } from "@/components/ui-bits";
import { PersonEditButton } from "@/components/person-edit-button";

export function CourtPersonSearch() {
  const [input, setInput] = useState("");
  const [term, setTerm] = useState("");
  const search = useServerFn(listPeople);
  const { data, isFetching, error } = useQuery({ queryKey: ["people", "inline-edit", term], queryFn: () => search({ data: { search: term, page: 0, pageSize: 25 } }), enabled: Boolean(term) });
  return <section className="mt-6 border-b border-border pb-6">
    <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setTerm(input.trim()); }}>
      <input aria-label="Find person to edit" className="field-input max-w-md" placeholder="Search person name, phone or NIRA…" value={input} onChange={(e) => setInput(e.target.value)} />
      <Button type="submit" disabled={!input.trim()}>Find person</Button>
    </form>
    {isFetching && <p role="status" className="mt-3 text-sm text-muted-foreground">Searching…</p>}
    {error && <p role="alert" className="mt-3 text-sm text-destructive">Could not search profiles.</p>}
    {term && data && <ul className="mt-3 divide-y divide-border">{data.rows.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="font-medium">{p.full_name}</span><PersonEditButton personId={p.id} /></li>)}{data.rows.length === 0 && <li className="py-3 text-sm text-muted-foreground">No matching people.</li>}</ul>}
  </section>;
}