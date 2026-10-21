import { TicketRetentionNotice } from "@/components/ticket-retention-notice";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, ChevronsUpDown, Search, ScanLine, ContactRound, UserRound, Landmark, FileText, Car, X, Ticket, ClipboardList } from "lucide-react";
import { queryOptions, useSuspenseQuery, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listCourts } from "@/lib/courts.functions";
import { CourtEditForm } from "@/components/court-edit-form";
import { PersonForm } from "@/components/person-form";
import { PersonEditButton } from "@/components/person-edit-button";
import { PersonIdentificationForm } from "@/components/person-identification-form";
import { PersonLookupForm } from "@/components/person-lookup";
import { RecordEditForm, VehicleEditForm } from "@/components/record-edit-form";
import { Modal } from "@/components/ui-bits";
import { IncidentAddFlow } from "@/components/incident-forms";
import { TicketRegister, ticketRegisterQuery } from "@/components/ticket-register";
import { CourtCaseActions } from "@/components/court-case-actions";
import { SavedRecordEditButton } from "@/components/record-actions";
import { getCourtDashboard } from "@/lib/cases.functions";
import { AppHeader } from "@/components/app-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { BANADIR_CITIES, BANADIR_STATE, filterCourtsByLocation, listCourtCases, searchCourtCases } from "@/lib/court-search";
import { searchPersonOptions } from "@/lib/person-option-search";
import { matchesScannedIdentifier, type ScanIdentificationType } from "@/lib/identification-scan";
import { IdentificationScanDialog } from "@/components/identification-scan-dialog";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

import { filterByPersonStatus, PERSON_STATUSES, personStatusLabel, type PersonStatusFilter } from "@/lib/person-status";
import { listPeopleOptions } from "@/lib/people.functions";

const dashQuery = () => queryOptions({ queryKey: ["court-dashboard"], queryFn: () => getCourtDashboard() });

export const Route = createFileRoute("/_authenticated/court-dashboard")({
  head: () => ({
    meta: [
      { title: "Courts dashboard — People Registry" },
      { name: "description", content: "Search people, cases and traffic tickets by person, date, payment status or handling officer in the Courts dashboard." },
      { property: "og:title", content: "Courts dashboard — People Registry" },
      { property: "og:description", content: "Find people, cases, courts and linked traffic tickets with officer, date and payment-status filters." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(dashQuery()), context.queryClient.ensureQueryData(ticketRegisterQuery())]); },
  errorComponent: ({ error }) => <div role="alert" className="p-8">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="p-8">Not found.</div>,
  component: CourtDashboardPage,
});

function CourtDashboardPage() {
  const { data } = useSuspenseQuery(dashQuery());
  const [q, setQ] = useState("");
  const [submittedQ, setSubmittedQ] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [statusFilter, setStatusFilter] = useState<PersonStatusFilter>("all");
  const [scanOpen, setScanOpen] = useState(false);
  const [scanSearch, setScanSearch] = useState<{ type: ScanIdentificationType; number: string } | null>(null);
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  const [locationOpen, setLocationOpen] = useState(false);
  const [courtForm, setCourtForm] = useState<"add" | "edit" | null>(null);
  const [addPersonOpen, setAddPersonOpen] = useState(false);
  const [identificationOpen, setIdentificationOpen] = useState(false);
  const [addKind, setAddKind] = useState<"case" | "vehicle" | null>(null);
  const [addRecordPerson, setAddRecordPerson] = useState("");
  const [incident, setIncident] = useState<"ticket" | "report" | null>(null);
  const closeRecord = () => { setAddKind(null); setAddRecordPerson(""); };
  const loadCourts = useServerFn(listCourts);
  const { data: savedCourts = [] } = useQuery({ queryKey: ["courts"], queryFn: () => loadCourts() });
  const loadPeople = useServerFn(listPeopleOptions);
  const { data: people = [], isFetching: peopleLoading, error: peopleError } = useQuery({ queryKey: ["people-options"], queryFn: () => loadPeople(), enabled: hasSearched });
  const selectedCourt = savedCourts.find((c) => c.name.toLowerCase() === city.toLowerCase());
  const locationGroups = filterCourtsByLocation(data, state, city);
  const activeScan = scanSearch?.number === submittedQ ? scanSearch : null;
  const results = filterByPersonStatus(activeScan ? listCourtCases(locationGroups).filter((record) => matchesScannedIdentifier(record, activeScan.type, activeScan.number)) : submittedQ.trim() ? searchCourtCases(locationGroups, "", submittedQ) : state || city ? listCourtCases(locationGroups) : [], statusFilter);
  const matchedPeople = filterByPersonStatus(activeScan ? people.filter((person) => matchesScannedIdentifier(person, activeScan.type, activeScan.number)) : searchPersonOptions(people, submittedQ), statusFilter);
  const personResults = matchedPeople.filter((person) => !results.some((record) => record.person_id === person.id) && (!state && !city || locationGroups.some((group) => [...group.pending, ...group.open, ...group.closed].some((record) => record.person_id === person.id))));
  const courtResults = savedCourts.filter((item) => !activeScan && submittedQ.trim() && filterCourtsByLocation([{ court: item.name }], state, city).length > 0 && [item.name, item.case_prefix, item.id].some((value) => value.toLowerCase().includes(submittedQ.trim().toLowerCase())));
  const resultCount = results.length + personResults.length + courtResults.length;
  const locationLabel = city || state;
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
              setScanSearch(null);
              setSubmittedQ(q);
              setHasSearched(Boolean(state || city || q.trim()));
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
            {q && <Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-full" aria-label="Clear search" onClick={() => { setQ(""); setSubmittedQ(""); setHasSearched(Boolean(state || city)); }}><X className="size-4" /></Button>}
            <TooltipProvider><Tooltip><TooltipTrigger asChild><Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-full" aria-label="Scan Driver License or NIRA" onClick={() => setScanOpen(true)}><ScanLine className="size-5" /></Button></TooltipTrigger><TooltipContent>Scan Driver License / NIRA</TooltipContent></Tooltip></TooltipProvider>
            <Button type="submit" size="icon" className="shrink-0 rounded-full" aria-label="Search" disabled={!state && !city && !q.trim()}><Search className="size-4" /></Button>
          </form>
          <div className="mt-3 text-center text-xs leading-6 text-muted-foreground">Find anyone or anything — people, cases, vehicles and courts, all in one search</div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2">
            <Popover open={locationOpen} onOpenChange={setLocationOpen}>
              <PopoverTrigger asChild>
                <Button id="court-location-selector" variant="ghost" role="combobox" aria-expanded={locationOpen} aria-label="Court name" className="max-w-full gap-2 rounded-md text-muted-foreground">
                  <Landmark className="size-4 shrink-0" />
                  <span className="truncate">{state ? (city ? `${state} · ${city}` : state) : "Court name"}</span>
                  <ChevronsUpDown className="ml-2 size-4 shrink-0 text-muted-foreground" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-72 max-w-[calc(100vw-2rem)] p-0">
                <Command>
                  {!state ? (
                    <CommandList>
                      <CommandGroup heading="State name">
                        <CommandItem value="All" onSelect={() => { setState(""); setCity(""); setQ(""); setSubmittedQ(""); setHasSearched(false); setLocationOpen(false); }}>
                          <Check className={!state ? "size-4" : "size-4 invisible"} />
                          All
                        </CommandItem>
                        <CommandItem value={BANADIR_STATE} onSelect={() => { setState(BANADIR_STATE); setCity(""); setQ(""); setSubmittedQ(""); setHasSearched(true); }}>
                          <Check className={state === BANADIR_STATE ? "size-4" : "size-4 invisible"} />
                          {BANADIR_STATE}
                        </CommandItem>
                      </CommandGroup>
                      <CommandGroup heading="Manage">
                        <CommandItem value="Add court" onSelect={() => { setLocationOpen(false); setCourtForm("add"); }}>
                          <Landmark className="size-4" />
                          Add court
                        </CommandItem>
                      </CommandGroup>
                    </CommandList>
                  ) : (
                    <>
                      <CommandInput placeholder="Search city names…" aria-label="Search city names" />
                      <CommandList>
                        <CommandEmpty>No cities found.</CommandEmpty>
                        <CommandGroup heading={`${state} · City name`}>
                          <CommandItem value="Change state" onSelect={() => { setState(""); setCity(""); }}>
                            ← Change state
                          </CommandItem>
                          <CommandItem value="All cities" onSelect={() => { setCity(""); setQ(""); setSubmittedQ(""); setHasSearched(true); setLocationOpen(false); }}>
                            <Check className={!city ? "size-4" : "size-4 invisible"} />
                            All cities
                          </CommandItem>
                          {BANADIR_CITIES.map((name) => (
                            <CommandItem key={name} value={name} onSelect={() => { setCity(name); setQ(""); setSubmittedQ(""); setHasSearched(true); setLocationOpen(false); }}>
                              <Check className={city === name ? "size-4" : "size-4 invisible"} />
                              {name}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </>
                  )}
                </Command>
              </PopoverContent>
            </Popover>
            <div className="flex items-center gap-2">
              <label htmlFor="dashboard-person-status" className="text-xs text-muted-foreground">Person status</label>
              <select id="dashboard-person-status" className="field-input h-8 w-32 py-0 text-xs" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as PersonStatusFilter)}>
                <option value="all">All</option>
                {PERSON_STATUSES.map((status) => <option key={status} value={status}>{personStatusLabel(status)}</option>)}
              </select>
            </div>
            <span className="h-4 border-l border-border" aria-hidden="true" />
            <Button size="sm" variant="ghost" className="h-8 rounded-md px-2.5 text-muted-foreground" onClick={() => setAddKind("case")}><FileText className="size-4" />Add criminal record</Button>
            <Button size="sm" variant="ghost" className="h-8 rounded-md px-2.5 text-muted-foreground" onClick={() => setAddPersonOpen(true)}><UserRound className="size-4" />Add person</Button>
            <Button size="sm" variant="ghost" className="h-8 rounded-md px-2.5 text-muted-foreground" onClick={() => setAddKind("vehicle")}><Car className="size-4" />Add vehicle</Button>
            <Button size="sm" variant="ghost" className="h-8 rounded-md px-2.5 text-muted-foreground" onClick={() => setIdentificationOpen(true)}><ContactRound className="size-4" />Record identification</Button>
            <Button size="sm" variant="ghost" className="h-8 rounded-md px-2.5 text-muted-foreground" onClick={() => setIncident("ticket")}><Ticket className="size-4" />Traffic ticket</Button>
            <Button asChild size="sm" variant="ghost"><Link to="/ticket-templates"><Ticket className="size-4" />Ticket templates</Link></Button>
            <Button asChild size="sm" variant="ghost"><Link to="/fines-collection"><ClipboardList className="size-4" />Fines collection</Link></Button>
            <Button size="sm" variant="ghost" className="h-8 rounded-md px-2.5 text-muted-foreground" onClick={() => setIncident("report")}><ClipboardList className="size-4" />Police report</Button>
            {selectedCourt && <Button size="sm" variant="ghost" className="h-8 rounded-md px-2.5 text-muted-foreground" onClick={() => setCourtForm("edit")}><Landmark className="size-4" />Edit court</Button>}
          </div>
          <div className="mt-4 border-t border-border pt-2" aria-hidden="true" />
        </section>
        {hasSearched && (
          <div className="border-t border-border pt-6">
          <p role="status" className="text-sm text-muted-foreground">
            {peopleLoading ? "Searching…" : resultCount > 0
              ? `${resultCount} result${resultCount === 1 ? "" : "s"} found for “${submittedQ.trim() || locationLabel}”.`
              : `No results found for “${submittedQ.trim() || locationLabel}”.`}
          </p>
          {peopleError && <p role="alert" className="mt-3 text-sm text-destructive">Could not search people. Try again.</p>}
          <ul className="mt-3 divide-y divide-border">{courtResults.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span>{item.name} · {item.case_prefix}</span><Button variant="outline" onClick={() => { setState(BANADIR_STATE); setCity(item.name); setCourtForm("edit"); }}>Edit court</Button></li>)}{personResults.map((person) => <li key={person.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><span className="min-w-0 break-words font-medium">{person.full_name}<small className="ml-2 font-normal text-muted-foreground">{personStatusLabel(person.person_status)}</small></span><PersonEditButton personId={person.id} /></li>)}</ul>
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
                    <p className="text-xs text-muted-foreground">Person status: {personStatusLabel(record.person_status)}</p>
                  </div>
                  <span className={`badge-status-${record.status} rounded-md px-2 py-1 text-xs font-medium`}>{record.status.toUpperCase()}</span>
                </Link>
                <div className="flex flex-wrap gap-2 pb-4"><SavedRecordEditButton personId={record.person_id} recordId={record.id} kind="case" /><PersonEditButton personId={record.person_id} label="Edit profile / official details" /><CourtCaseActions caseId={record.id} /></div>
              </li>
            ))}
          </ul>
          </div>
        )}
        <TicketRetentionNotice />
        <TicketRegister />
      </main>
      {incident && <IncidentAddFlow kind={incident} onClose={() => setIncident(null)} />}
      {identificationOpen && <PersonIdentificationForm onClose={() => setIdentificationOpen(false)} />}
      {scanOpen && <IdentificationScanDialog onClose={() => setScanOpen(false)} onSearch={(type, number) => { setQ(number); setSubmittedQ(number); setScanSearch({ type, number }); setHasSearched(true); setScanOpen(false); }} />}
      <CourtEditForm open={courtForm !== null} court={courtForm === "edit" ? selectedCourt : undefined} onClose={() => setCourtForm(null)} />
      {addPersonOpen && <PersonForm open person={null} onClose={() => setAddPersonOpen(false)} />}
      <Modal open={addKind !== null && !addRecordPerson} title="Select person" onClose={closeRecord}>
        <PersonLookupForm onSelect={setAddRecordPerson} />
      </Modal>
      {addKind === "case" && addRecordPerson && <RecordEditForm open personId={addRecordPerson} defaultJurisdiction={city} onClose={closeRecord} />}
      {addKind === "vehicle" && addRecordPerson && <VehicleEditForm open personId={addRecordPerson} onClose={closeRecord} />}
    </div>
  );
}
