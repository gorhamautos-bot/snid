import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ChevronsUpDown, Search, Plus, UserRound, Landmark, FileText, Car, X } from "lucide-react";
import { queryOptions, useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listCourts } from "@/lib/courts.functions";
import { CourtEditForm } from "@/components/court-edit-form";
import { PersonForm } from "@/components/person-form";
import { PersonEditButton } from "@/components/person-edit-button";
import { PersonLookupForm } from "@/components/person-lookup";
import { RecordEditForm, VehicleEditForm } from "@/components/record-edit-form";
import { Modal } from "@/components/ui-bits";
import { CourtCaseActions } from "@/components/court-case-actions";
import { SavedRecordEditButton } from "@/components/record-actions";
import { getCourtDashboard } from "@/lib/cases.functions";
import { AppHeader } from "@/components/app-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { searchCourtCases } from "@/lib/court-search";
import { searchPersonOptions } from "@/lib/person-option-search";

import { listPeopleOptions } from "@/lib/people.functions";

const dashQuery = () => queryOptions({ queryKey: ["court-dashboard"], queryFn: () => getCourtDashboard() });

export const Route = createFileRoute("/_authenticated/court-dashboard")({
  head: () => ({
    meta: [
      { title: "Courts dashboard — People Registry" },
      { name: "description", content: "Search People Registry by person, case number, registration, plate, identification, license or court." },
      { property: "og:title", content: "Courts dashboard — People Registry" },
      { property: "og:description", content: "Find people, cases and courts in one unified staff search." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(dashQuery()),
  errorComponent: ({ error }) => <div role="alert" className="p-8">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="p-8">Not found.</div>,
  component: CourtDashboardPage,
});

function CourtDashboardPage() {
  const { data } = useSuspenseQuery(dashQuery());
  const [q, setQ] = useState("");
  const [submittedQ, setSubmittedQ] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [court, setCourt] = useState("");
  const [selectorOpen, setSelectorOpen] = useState(false);
  const [courtForm, setCourtForm] = useState<"add" | "edit" | null>(null);
  const [addPersonOpen, setAddPersonOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [addKind, setAddKind] = useState<"case" | "vehicle" | null>(null);
  const [addRecordPerson, setAddRecordPerson] = useState("");
  const closeRecord = () => { setAddKind(null); setAddRecordPerson(""); };
  const loadCourts = useServerFn(listCourts);
  const { data: savedCourts = [] } = useQuery({ queryKey: ["courts"], queryFn: () => loadCourts() });
  const loadPeople = useServerFn(listPeopleOptions);
  const { data: people = [], isFetching: peopleLoading, error: peopleError } = useQuery({ queryKey: ["people-options"], queryFn: () => loadPeople(), enabled: hasSearched });
  const selectedCourt = savedCourts.find((c) => c.name === court);
  const courts = [...new Set([...data.map((group) => group.court), ...savedCourts.map((c) => c.name)])].sort((a, b) => a.localeCompare(b));
  const results = searchCourtCases(data, court, submittedQ);
  const personResults = searchPersonOptions(people, submittedQ).filter((person) => !results.some((record) => record.person_id === person.id) && (!court || data.some((group) => group.court === court && [...group.pending, ...group.open, ...group.closed].some((record) => record.person_id === person.id))));
  const courtResults = savedCourts.filter((item) => submittedQ.trim() && (!court || item.name === court) && [item.name, item.case_prefix, item.id].some((value) => value.toLowerCase().includes(submittedQ.trim().toLowerCase())));
  const resultCount = results.length + personResults.length + courtResults.length;
  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto w-full max-w-4xl px-4 pb-12 sm:px-6">
        <section className={`mx-auto max-w-2xl transition-[padding] motion-reduce:transition-none ${hasSearched ? "pt-10 pb-6" : "pt-20 pb-12 sm:pt-28"}`}>
          <div className="mb-8 text-center">
            <Landmark className="mx-auto mb-4 size-10 text-primary" strokeWidth={1.5} aria-hidden="true" />
            <h1 className="text-3xl font-semibold sm:text-4xl">Courts dashboard</h1>
          </div>
          <form
            role="search"
            className="flex min-h-14 items-center gap-2 rounded-full border border-input bg-card px-4 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20 sm:px-5"
            onSubmit={(e) => {
              e.preventDefault();
              setSubmittedQ(q);
              setHasSearched(Boolean(court || q.trim()));
            }}
          >
            <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <Input
              id="court-case-search"
              aria-label="Search everything"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search everything…"
              className="h-12 min-w-0 flex-1 border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 [&::-webkit-search-cancel-button]:hidden"
            />
            {q && <Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-full" aria-label="Clear search" onClick={() => { setQ(""); setSubmittedQ(""); setHasSearched(false); }}><X className="size-4" /></Button>}
            <Button type="submit" size="icon" className="shrink-0 rounded-full" aria-label="Search" disabled={!court && !q.trim()}><Search className="size-4" /></Button>
          </form>
          <div className="mt-3 text-center text-xs leading-6 text-muted-foreground">Name · Date of birth · Case · Registration · Plate · NIRA ID · Driver license · Court</div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Popover open={selectorOpen} onOpenChange={setSelectorOpen}>
              <PopoverTrigger asChild>
                <Button id="court-selector" variant="ghost" role="combobox" aria-expanded={selectorOpen} aria-label="Court Names" className="max-w-full gap-2 rounded-md text-muted-foreground">
                  <Landmark className="size-4 shrink-0" />
                  <span className="truncate">{court || "All courts"}</span>
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 text-muted-foreground" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-72 max-w-[calc(100vw-2rem)] p-0">
                <Command>
                  <CommandInput placeholder="Search court names…" aria-label="Search court names" />
                  <CommandList>
                    <CommandEmpty>No courts found.</CommandEmpty>
                    <CommandGroup>
                       <CommandItem value="All courts" onSelect={() => { setCourt(""); setSubmittedQ(""); setHasSearched(false); setSelectorOpen(false); }}>
                         <Check className={!court ? "size-4" : "size-4 invisible"} />
                         All courts
                       </CommandItem>
                      {courts.map((name) => (
                         <CommandItem key={name} value={name} onSelect={() => { setCourt(name); setQ(""); setSubmittedQ(""); setHasSearched(false); setSelectorOpen(false); }}>
                          <Check className={court === name ? "size-4" : "size-4 invisible"} />
                          {name}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            <span className="h-4 border-l border-border" aria-hidden="true" />
            <Popover open={actionsOpen} onOpenChange={setActionsOpen}>
              <PopoverTrigger asChild><Button variant="ghost" className="rounded-md text-muted-foreground"><Plus className="size-4" />Add new<ChevronsUpDown className="size-3" /></Button></PopoverTrigger>
              <PopoverContent className="w-60 p-1" align="center">
                <Button variant="ghost" className="w-full justify-start rounded-md" onClick={() => { setActionsOpen(false); setAddPersonOpen(true); }}><UserRound className="size-4" />Add person</Button>
                <Button variant="ghost" className="w-full justify-start rounded-md" onClick={() => { setActionsOpen(false); setCourtForm("add"); }}><Landmark className="size-4" />Add court</Button>
                <Button variant="ghost" className="w-full justify-start rounded-md" onClick={() => { setActionsOpen(false); setAddKind("case"); }}><FileText className="size-4" />Add criminal record</Button>
                <Button variant="ghost" className="w-full justify-start rounded-md" onClick={() => { setActionsOpen(false); setAddKind("vehicle"); }}><Car className="size-4" />Add vehicle</Button>
                {selectedCourt && <Button variant="ghost" className="w-full justify-start rounded-md" onClick={() => { setActionsOpen(false); setCourtForm("edit"); }}>Edit court</Button>}
              </PopoverContent>
            </Popover>
          </div>
        </section>
        {hasSearched && (
          <div className="border-t border-border pt-6">
          <p role="status" className="text-sm text-muted-foreground">
            {peopleLoading ? "Searching…" : resultCount > 0
              ? `${resultCount} result${resultCount === 1 ? "" : "s"} found for “${submittedQ.trim() || court}”.`
              : `No results found for “${submittedQ.trim() || court}”.`}
          </p>
          {peopleError && <p role="alert" className="mt-3 text-sm text-destructive">Could not search people. Try again.</p>}
          <ul className="mt-3 divide-y divide-border">{courtResults.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span>{item.name} · {item.case_prefix}</span><Button variant="outline" onClick={() => { setCourt(item.name); setCourtForm("edit"); }}>Edit court</Button></li>)}{personResults.map((person) => <li key={person.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="min-w-0 break-words font-medium">{person.full_name}</span><PersonEditButton personId={person.id} /></li>)}</ul>
          <ul className="mt-3 divide-y divide-border">
            {results.map((record) => (
              <li key={record.id} className="overflow-hidden">
                <Link
                  to="/cases/$id"
                  params={{ id: record.id }}
                  className="flex flex-wrap items-center justify-between gap-3 py-4 transition-colors hover:bg-secondary/40"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-primary break-words">{record.case_number || record.offense}</span>
                    <p className="text-sm text-muted-foreground break-words">{record.person_name} · {record.court}</p>
                  </div>
                  <span className={`badge-status-${record.status} rounded-md px-2 py-1 text-xs font-medium`}>{record.status.toUpperCase()}</span>
                </Link>
                <div className="flex flex-wrap gap-2 pb-4"><SavedRecordEditButton personId={record.person_id} recordId={record.id} kind="case" /><PersonEditButton personId={record.person_id} label="Edit profile / official details" /><CourtCaseActions caseId={record.id} /></div>
              </li>
            ))}
          </ul>
          </div>
        )}
      </main>
      <CourtEditForm open={courtForm !== null} court={courtForm === "edit" ? selectedCourt : undefined} onClose={() => setCourtForm(null)} />
      {addPersonOpen && <PersonForm open person={null} onClose={() => setAddPersonOpen(false)} />}
      <Modal open={addKind !== null && !addRecordPerson} title="Select person" onClose={closeRecord}>
        <PersonLookupForm onSelect={setAddRecordPerson} />
      </Modal>
      {addKind === "case" && addRecordPerson && <RecordEditForm open personId={addRecordPerson} onClose={closeRecord} />}
      {addKind === "vehicle" && addRecordPerson && <VehicleEditForm open personId={addRecordPerson} onClose={closeRecord} />}
    </div>
  );
}
