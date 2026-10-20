import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listPeopleOptions } from "@/lib/people.functions";
import { Button } from "@/components/ui-bits";
import { completePersonLookup, emptyPersonLookup, findPersonByFullDetails, searchPersonOptions, type PersonLookup } from "@/lib/person-option-search";
import { useLocation } from "@tanstack/react-router";
import { canBrowsePeopleWithoutLookup } from "@/lib/editing-location";

export function PersonLookupForm({ onSelect }: { onSelect: (id: string) => void }) {
  const { pathname } = useLocation();
  const browse = canBrowsePeopleWithoutLookup(pathname);
  const [query, setQuery] = useState("");
  const [details, setDetails] = useState(emptyPersonLookup);
  const [submitted, setSubmitted] = useState<PersonLookup | null>(null);
  const [personId, setPersonId] = useState("");
  const load = useServerFn(listPeopleOptions);
  const { data: people = [], isFetching, error } = useQuery({ queryKey: ["people-options"], queryFn: () => load() });
  const matches = browse ? (query.trim() ? searchPersonOptions(people, query) : []) : submitted ? findPersonByFullDetails(people, submitted) : [];
  const searched = browse ? Boolean(query.trim()) : Boolean(submitted);
  const change = (key: keyof PersonLookup, value: string) => { setDetails((current) => ({ ...current, [key]: value })); setSubmitted(null); setPersonId(""); };
  return <>
    {browse ? <div className="mb-4"><label className="field-label" htmlFor="person-browse-search">Search people</label><input id="person-browse-search" type="search" className="field-input" placeholder="Name, birth date, ID, license or plate…" value={query} onChange={(e) => { setQuery(e.target.value); setPersonId(""); }} /></div> : <form className="mb-4 space-y-3" onSubmit={(e) => { e.preventDefault(); if (completePersonLookup(details)) setSubmitted({ ...details }); setPersonId(""); }}>
      <div className="grid gap-3 sm:grid-cols-2">{([["first_name", "First name"], ["middle_name", "MIDDLE NAME"], ["last_name", "Last name"], ["date_of_birth", "Date of birth"]] as const).map(([key, label]) => <div key={key}><label className="field-label" htmlFor={`person-find-${key}`}>{label}</label><input id={`person-find-${key}`} className="field-input" type={key === "date_of_birth" ? "date" : "text"} required={key !== "middle_name"} value={details[key]} onChange={(e) => change(key, e.target.value)} /></div>)}</div>
      <div><label className="field-label" htmlFor="person-find-type">Identification type</label><select id="person-find-type" className="field-input" value={details.identifier_type} onChange={(e) => { change("identifier_type", e.target.value); change("identifier", ""); }}><option value="national_id">ID Number (NIRA)</option><option value="driver_license_number">Driver License Number</option><option value="case_number">Case Number</option><option value="plate_number">Plate Number</option><option value="registration_number">Registration Number</option></select></div>
      <div><label className="field-label" htmlFor="person-find-identifier">{details.identifier_type === "national_id" ? "ID Number (NIRA)" : details.identifier_type === "driver_license_number" ? "Driver License Number" : details.identifier_type === "case_number" ? "Case Number" : details.identifier_type === "plate_number" ? "Plate Number" : "Registration Number"}</label><input id="person-find-identifier" required className="field-input" value={details.identifier} onChange={(e) => change("identifier", e.target.value)} /></div>
      <Button type="submit" disabled={!completePersonLookup(details) || isFetching}>Search</Button>
    </form>}
    {error && <p role="alert" className="mb-3 text-sm text-destructive">Could not load people. Close and try again.</p>}
    {isFetching && <p role="status" className="mb-3 text-sm text-muted-foreground">Loading people…</p>}
    {searched && <>{(browse || submitted) && !isFetching && <p role="status" className="mb-3 text-sm text-muted-foreground">{matches.length} matching {matches.length === 1 ? "person" : "people"}</p>}
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (matches.some((p) => p.id === personId)) onSelect(personId); }}>
      <div className="max-h-64 space-y-2 overflow-y-auto">{matches.map((p) => <label key={p.id} className="flex cursor-pointer items-start gap-3 rounded-md border border-border p-3"><input type="radio" name="selected-person" value={p.id} checked={personId === p.id} onChange={() => setPersonId(p.id)} className="mt-1" /><span className="min-w-0"><span className="block break-words font-semibold">{p.full_name}</span><span className="block text-xs text-muted-foreground">{p.date_of_birth}</span></span></label>)}</div>
      <Button type="submit" disabled={!personId || isFetching || Boolean(error)}>Continue</Button>
    </form></>}
  </>;
}