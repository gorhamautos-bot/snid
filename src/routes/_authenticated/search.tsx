import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Search, ShieldCheck, LockKeyhole, FolderSearch, UsersRound, Files, Car, FileText, X, ScanLine } from "lucide-react";

import { AppHeader } from "@/components/app-header";
import { PersonPhoto } from "@/components/person-photo";
import { wantedLabel, wantedClass } from "@/lib/wanted";
import somaliPoliceForceAsset from "@/assets/somali-police-force.png.asset.json";
const emblemUrl = somaliPoliceForceAsset.url;
import { Button } from "@/components/ui-bits";
import { globalSearch } from "@/lib/search.functions";
import { caseStatusBadgeClass } from "@/lib/utils";
import { ExpiryStatusNotice } from "@/components/expiry-status";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PersonEditButton } from "@/components/person-edit-button";
import { AddRecordActions, SavedRecordEditButton } from "@/components/record-actions";
import { IncidentAddFlow } from "@/components/incident-forms";
import { parseSearchScope, type SearchScope } from "@/lib/search-scope";
import { IdentificationScanDialog } from "@/components/identification-scan-dialog";

type SearchSearch = { q?: string | undefined; scope?: SearchScope | undefined; restricted?: boolean | undefined };

export const Route = createFileRoute("/_authenticated/search")({
  validateSearch: (search: Record<string, unknown>): SearchSearch => {
    const q = typeof search["q"] === "string" && search["q"] !== "" ? search["q"] : undefined;
    const scope = parseSearchScope(search["scope"]);
    const restricted = search["restricted"] === true || search["restricted"] === "true" ? true : undefined;
    return { q, scope, restricted };
  },
  loaderDeps: ({ search }) => ({ q: search.q ?? "", scope: search.scope ?? "all" }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData({
      queryKey: ["global-search", deps.q, deps.scope],
      queryFn: () => globalSearch({ data: { q: deps.q, scope: deps.scope } }),
    });
  },
  errorComponent: () => (
    <div className="page-shell">
      <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
        Could not run the search. Please try again.
      </p>
    </div>
  ),
  head: () => ({
    meta: [
      { title: "Police Records Lookup — SNID" },
      { name: "description", content: "Search authorized SNID records and process linked tickets, officer assignments, due dates and recorded payments." },
      { property: "og:title", content: "Police Records Lookup — SNID" },
      { property: "og:description", content: "Search authorized SNID records and process linked tickets, officer assignments, due dates and recorded payments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SearchPage,
});

function SearchPage() {
  const [incident, setIncident] = useState<"ticket" | "report" | "warning" | null>(null);
  const [personIncident, setPersonIncident] = useState<{ kind: "ticket" | "report" | "warning"; personId: string } | null>(null);
  const { q = "", scope = "all", restricted } = Route.useSearch();
  const fetchSearch = useServerFn(globalSearch);
  const [input, setInput] = useState(q);
  const [selectedScope, setSelectedScope] = useState<SearchScope>(scope);
  const [scanOpen, setScanOpen] = useState(false);

  const { data } = useSuspenseQuery({
    queryKey: ["global-search", q, scope],
    queryFn: () => fetchSearch({ data: { q, scope } }),
  });

  const [agreed, setAgreed] = useState(
    () => typeof window !== "undefined" && window.sessionStorage.getItem("snid-search-agreed") === "1",
  );

  const total = data.people.length + data.cases.length + data.vehicles.length + data.documents.length + data.reports.length + data.tickets.length + data.warnings.length;

  if (!agreed) {
    return (
      <SearchGate
        onAgree={() => {
          window.sessionStorage.setItem("snid-search-agreed", "1");
          setAgreed(true);
        }}
      />
    );
  }

  return (
    <div className="police-lookup flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="flex-1">
        <div className="page-shell">
          {restricted && (
            <p role="alert" className="mt-4 rounded-md bg-secondary p-3 text-sm">
              Your access to that page has been restricted by your manager or supervisor. Contact your administrator if you
              believe this is a mistake.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase text-muted-foreground">
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              SNID / Records bureau
            </div>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><LockKeyhole className="size-3.5" aria-hidden="true" /> Authorized staff only</span>
          </div>
          <div className="mt-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold sm:text-4xl">Police records lookup</h1>
              <p className="mt-3 text-sm text-muted-foreground">Person records · Criminal cases · Vehicle registrations · Documents</p>
            </div>
            <div className="flex flex-wrap gap-2 pt-1"><AddRecordActions /><button type="button" className="rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-secondary" onClick={() => setIncident("ticket")}>+ Traffic ticket</button><button type="button" className="rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-secondary" onClick={() => setIncident("report")}>+ Police report</button><button type="button" className="rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-secondary" onClick={() => setIncident("warning")}>+ Police warning</button>{incident && <IncidentAddFlow kind={incident} onClose={() => setIncident(null)} />}</div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const term = input.trim();
              window.location.assign(`/search?scope=${selectedScope}${term ? `&q=${encodeURIComponent(term)}` : ""}`);
            }}
            className="mt-8 flex flex-wrap items-end gap-3 border-y border-border bg-muted/40 py-5"
          >
            <div className="w-full sm:w-44">
              <label className="field-label" id="record-category-label">Record category</label>
              <Select value={selectedScope} onValueChange={(value) => setSelectedScope(parseSearchScope(value))}>
                <SelectTrigger className="h-11 w-full bg-card" aria-label="Search category"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="all">All records</SelectItem><SelectItem value="vehicles">Vehicles only</SelectItem><SelectItem value="reports">Police reports</SelectItem><SelectItem value="tickets">Tickets</SelectItem><SelectItem value="warnings">Police warnings</SelectItem></SelectContent>
              </Select>
            </div>
            <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
              <label className="field-label" htmlFor="police-record-query">Plate number, name or record number</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3.5 size-4 text-muted-foreground" aria-hidden="true" />
                <input
                  id="police-record-query"
                  className="field-input h-11 pl-10"
                  aria-label={selectedScope === "vehicles" ? "Plate number, vehicle make, model or registration number" : "Search registry"}
                  placeholder={selectedScope === "vehicles" ? "Plate, registration, make or model" : selectedScope === "reports" ? "Report number, type, officer or location" : selectedScope === "tickets" ? "Ticket number, violation, plate or officer" : selectedScope === "warnings" ? "Warning number, type, officer or location" : "Plate number, name, NIRA, license, case or ticket"}
                  maxLength={120}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  autoFocus
                />
              </div>
            </div>
            <Button type="submit" className="h-11 px-5"><Search className="size-4" aria-hidden="true" />Search records</Button>
            <Button type="button" variant="outline" className="h-11 px-5" onClick={() => setScanOpen(true)}><ScanLine className="size-4" aria-hidden="true" />Scan ID</Button>
            {q && (
              <Button
                variant="ghost"
                type="button"
                onClick={() => {
                  setInput("");
                  window.location.assign(`/search?scope=${selectedScope}`);
                }}
              >
                <X className="size-4" aria-hidden="true" /> Clear
              </Button>
            )}
          </form>

          {!q ? (
            <div className="flex flex-col items-center py-16 text-center sm:py-20">
              <FolderSearch className="size-12 stroke-1 text-muted-foreground" aria-hidden="true" />
              <h2 className="mt-5 text-lg font-semibold">Records lookup</h2>
              <p className="mt-2 text-sm text-muted-foreground">No search submitted</p>
              <div className="mt-8 flex flex-wrap justify-center gap-x-7 gap-y-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-2"><UsersRound className="size-4" />People</span>
                <span className="flex items-center gap-2"><Files className="size-4" />Cases</span>
                <span className="flex items-center gap-2"><Car className="size-4" />Vehicles</span>
                <span className="flex items-center gap-2"><FileText className="size-4" />Documents</span>
              </div>
            </div>
          ) : total === 0 ? (
            <div className="py-16 text-center" role="status">
              <FolderSearch className="mx-auto size-10 stroke-1 text-muted-foreground" aria-hidden="true" />
              <h2 className="mt-4 text-lg font-semibold">No matching records</h2>
              <p className="mt-2 break-words text-sm text-muted-foreground">No results for “{q}”.</p>
            </div>
          ) : (
            <div className="mt-6 space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4" role="status">
                <h2 className="text-lg font-semibold">Search results <span className="ml-2 text-sm font-normal text-muted-foreground">{total} {total === 1 ? "match" : "matches"}</span></h2>
                <span className="min-w-0 break-words text-sm text-muted-foreground">“{q}”</span>
              </div>
              <ResultSection title="People" count={data.people.length}>
                {data.people.map((p) => (
                  <div key={p.id} className="rounded-lg border border-border bg-card p-4">
                  <div className="flex flex-wrap items-center gap-3">
                  <Link
                    key={p.id}
                    to="/people/$id"
                    params={{ id: p.id }}
                    className="flex min-w-0 flex-1 items-center gap-3 hover:text-primary"
                  >
                    <PersonPhoto path={p.photo_path} name={p.full_name} size="sm" wantedLevel={p.wanted_level} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.full_name}</span>
                      <span className={`block text-sm font-semibold ${wantedClass(p.wanted_level)}`}>{wantedLabel(p.wanted_level)}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[p.city, p.national_id ? `NIRA ${p.national_id}` : null].filter(Boolean).join(" · ") ||
                          "No location on file"}
                      </span>
                    </span>
                  </Link>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" onClick={() => setPersonIncident({ kind: "ticket", personId: p.id })}>Give ticket</Button>
                    <Button type="button" variant="outline" onClick={() => setPersonIncident({ kind: "report", personId: p.id })}>Police report</Button>
                    <Button type="button" variant="outline" onClick={() => setPersonIncident({ kind: "warning", personId: p.id })}>Issue warning</Button>
                    <PersonEditButton personId={p.id} />
                  </div>
                  </div>
                  <dl className="mt-4 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
                    <div><dt className="text-xs text-muted-foreground">Date of birth</dt><dd>{p.date_of_birth || "Not recorded"}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Address</dt><dd className="break-words">{[p.address, p.city].filter(Boolean).join(", ") || "Not recorded"}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">NIRA</dt><dd>{p.national_id || "Not recorded"}</dd></div>
                    <div><dt className="text-xs text-muted-foreground">Driver license</dt><dd>{p.driver_license_number || "Not recorded"}</dd></div>
                  </dl>
                  <div className="mt-4 space-y-3 border-t border-border pt-4 text-sm">
                    <details>
                      <summary className="cursor-pointer font-semibold">Tickets · {p.traffic_tickets?.length ?? 0}</summary>
                      <ul className="mt-2 space-y-2">{p.traffic_tickets?.map((ticket) => <li key={ticket.id} className="flex flex-wrap justify-between gap-2"><Link to="/people/$id" params={{ id: p.id }} className="min-w-0 break-words text-primary hover:underline">{ticket.ticket_number} · {ticket.violation}{ticket.violation_date ? ` · ${ticket.violation_date}` : ""}</Link><span className="capitalize text-muted-foreground">{ticket.status?.replace(/_/g, " ") || "Status not recorded"}</span></li>)}</ul>
                      {!p.traffic_tickets?.length && <p className="mt-2 text-muted-foreground">No current tickets on file.</p>}
                    </details>
                    <details>
                      <summary className="cursor-pointer font-semibold">Criminal history · {p.criminal_records?.length ?? 0}</summary>
                      <ul className="mt-2 space-y-2">{p.criminal_records?.map((record) => <li key={record.id} className="flex flex-wrap justify-between gap-2"><Link to="/cases/$id" params={{ id: record.id }} className="min-w-0 break-words text-primary hover:underline">{record.case_number || "Case"} · {record.offense}</Link>{record.status && <span className={caseStatusBadgeClass(record.status)}>{record.status}</span>}</li>)}</ul>
                      {!p.criminal_records?.length && <p className="mt-2 text-muted-foreground">No criminal records on file.</p>}
                    </details>
                    <details>
                      <summary className="cursor-pointer font-semibold">Warnings · {p.police_warnings?.length ?? 0}</summary>
                      <ul className="mt-2 space-y-2">{p.police_warnings?.map((warning) => <li key={warning.id} className="flex flex-wrap justify-between gap-2"><Link to="/people/$id" params={{ id: p.id }} className="min-w-0 break-words text-primary hover:underline">{warning.warning_number} · {warning.warning_type}{warning.issued_date ? ` · ${warning.issued_date}` : ""}</Link><span className="text-muted-foreground">{[warning.location, warning.officer_name ? `Officer ${warning.officer_name}` : null].filter(Boolean).join(" · ") || "Details not recorded"}</span></li>)}</ul>
                      {!p.police_warnings?.length && <p className="mt-2 text-muted-foreground">No warnings on file.</p>}
                    </details>
                    <div><h3 className="font-semibold">Expiry notices</h3><ExpiryStatusNotice label="NIRA" date={p.national_id_expiry_date} /><ExpiryStatusNotice label="Driver License" date={p.driver_license_expiry_date} /></div>
                    <Link to="/people/$id" params={{ id: p.id }} className="inline-block font-medium text-primary hover:underline">Full profile and history →</Link>
                  </div>
                  </div>
                ))}
              </ResultSection>

              <ResultSection title="Cases" count={data.cases.length}>
                {data.cases.map((c) => (
                  <div key={c.id} className="flex items-center gap-2">
                  <Link
                    key={c.id}
                    to="/cases/$id"
                    params={{ id: c.id }}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{c.offense}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {c.person_name}
                        {c.case_number ? ` · Case ${c.case_number}` : ""}
                      </span>
                    </span>
                    {c.status && <span className={caseStatusBadgeClass(c.status)}>{c.status}</span>}
                  </Link>
                  <PersonEditButton personId={c.person_id} />
                  </div>
                ))}
              </ResultSection>

              <ResultSection title="Tickets" count={data.tickets.length}>
                {data.tickets.map((t) => (
                  <div key={t.id} className="flex items-center gap-2">
                  <Link
                    key={t.id}
                    to="/people/$id"
                    params={{ id: t.person_id }}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{t.ticket_number} · {t.violation}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {t.person_name}
                        {t.violation_date ? ` · ${t.violation_date}` : ""}
                        {t.location ? ` · ${t.location}` : ""}
                        {t.plate_number ? ` · Plate ${t.plate_number}` : ""}
                        {t.officer_name ? ` · Officer ${t.officer_name}` : ""}
                      </span>
                    </span>
                    {t.status && <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-xs capitalize text-muted-foreground">{t.status.replace(/_/g, " ")}</span>}
                  </Link>
                  <PersonEditButton personId={t.person_id} />
                  </div>
                ))}
              </ResultSection>

              <ResultSection title="Police reports" count={data.reports.length}>
                {data.reports.map((r) => (
                  <div key={r.id} className="flex items-center gap-2">
                  <Link
                    key={r.id}
                    to="/people/$id"
                    params={{ id: r.person_id }}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{r.report_number} · {r.report_type}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {r.person_name}
                        {r.incident_date ? ` · Incident ${r.incident_date}` : ""}
                        {r.location ? ` · ${r.location}` : ""}
                        {r.officer_name ? ` · Officer ${r.officer_name}` : ""}
                      </span>
                    </span>
                    {r.status && <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-xs capitalize text-muted-foreground">{r.status.replace(/_/g, " ")}</span>}
                  </Link>
                  <PersonEditButton personId={r.person_id} />
                  </div>
                ))}
              </ResultSection>

              <ResultSection title="Police warnings" count={data.warnings.length}>
                {data.warnings.map((w) => (
                  <div key={w.id} className="flex items-center gap-2">
                  <Link
                    key={w.id}
                    to="/people/$id"
                    params={{ id: w.person_id }}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{w.warning_number} · {w.warning_type}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {w.person_name}
                        {w.issued_date ? ` · Issued ${w.issued_date}` : ""}
                        {w.location ? ` · ${w.location}` : ""}
                        {w.officer_name ? ` · Officer ${w.officer_name}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">Warning</span>
                  </Link>
                  <PersonEditButton personId={w.person_id} />
                  </div>
                ))}
              </ResultSection>

              <ResultSection title="Vehicles" count={data.vehicles.length}>
                {data.vehicles.map((v) => {
                  return (
                  <div key={v.id} className="flex items-center gap-2">
                  <Link
                    key={v.id}
                    to="/people/$id"
                    params={{ id: v.person_id }}
                    className="flex min-w-0 flex-1 flex-wrap items-start gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <PersonPhoto path={v.photo_path} name={v.person_name} size="sm" wantedLevel={v.wanted_level} />
                    <div className="min-w-0 flex-1">
                      <span className="block break-words font-medium">
                        {v.plate_number ?? "No plate number"}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {[v.make, v.model, v.year, v.color].filter(Boolean).join(" ")} · {v.person_name}
                      </span>
                      <div className="mt-2 space-y-1">
                        <ExpiryStatusNotice label="Plate" date={v.plate_expiry_date} />
                        <ExpiryStatusNotice label="NIRA" date={v.national_id_expiry_date} />
                        <ExpiryStatusNotice label="Driver License" date={v.driver_license_expiry_date} />
                      </div>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">Owner →</span>
                  </Link>
                  <div className="flex flex-wrap gap-2"><PersonEditButton personId={v.person_id} /><SavedRecordEditButton personId={v.person_id} recordId={v.id} kind="vehicle" /></div>
                  </div>
                  );
                })}
              </ResultSection>

              <ResultSection title="Documents" count={data.documents.length}>
                {data.documents.map((d) => (
                  <div key={d.id} className="flex items-center gap-2">
                  <Link
                    key={d.id}
                    to="/documents/$id"
                    params={{ id: d.id }}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{d.file_name ?? "Untitled document"}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {d.person_name}
                        {d.document_type ? ` · ${d.document_type}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">Open →</span>
                  </Link>
                  <PersonEditButton personId={d.person_id} />
                  </div>
                ))}
              </ResultSection>
            </div>
          )}
        </div>
      </main>
      {personIncident && (
        <IncidentAddFlow kind={personIncident.kind} personId={personIncident.personId} onClose={() => setPersonIncident(null)} />
      )}
      {scanOpen && (
        <IdentificationScanDialog
          mode="search"
          onClose={() => setScanOpen(false)}
          onSearch={(_type, number) => {
            setScanOpen(false);
            setInput(number);
            window.location.assign(`/search?scope=all&q=${encodeURIComponent(number)}`);
          }}
        />
      )}
    </div>
  );
}

function SearchGate({ onAgree }: { onAgree: () => void }) {
  return (
    <div className="flex min-h-screen flex-col bg-neutral-800">
      <AppHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-lg">
          <img
            src={emblemUrl}
            alt="Somali Police Force emblem"
            width={422}
            height={473}
            className="mx-auto h-36 w-auto sm:h-44"
          />
          <p className="mt-6 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            SOMALIA POLICE FORCE
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Records lookup</h1>
          <div className="mt-5 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-left">
            <p className="flex items-center gap-2 text-sm font-semibold text-destructive">
              <LockKeyhole className="size-4 shrink-0" aria-hidden="true" /> Restricted system — warning
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              This system contains confidential person, case, vehicle and document records. Access is
              limited to authorized staff. Every search is recorded, and misuse may lead to
              disciplinary or legal action.
            </p>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            By continuing you confirm you are authorized staff and agree to use these records only
            for official duties.
          </p>
          <Button type="button" className="mt-6 w-full" onClick={onAgree} autoFocus>
            <ShieldCheck className="size-4" aria-hidden="true" /> I agree — enter records lookup
          </Button>
        </div>
      </main>
    </div>
  );
}

function ResultSection({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  if (count === 0) return null;
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase text-muted-foreground">
        {title} · {count}
      </h2>
      <div className="space-y-2">{children}</div>
    </section>
  );
}
