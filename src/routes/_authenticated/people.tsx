import { createFileRoute, useNavigate, useLocation } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { listPeople, deletePerson, type PersonRow } from "@/lib/people.functions";
import { useRecordPermissions } from "@/hooks/use-record-permissions";
import { PersonForm } from "@/components/person-form";
import { PersonIdentificationAlerts } from "@/components/identification-expiry";
import { PersonPhoto } from "@/components/person-photo";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";
import { formatProfilePhone } from "@/lib/phone-entry";
import { personStatusLabel } from "@/lib/person-status";
import { personAge } from "@/lib/person-age";
import { canDeleteProfiles, personRefreshKeys } from "@/lib/editing-location";

type PeopleSearch = { q?: string | undefined; page?: number | undefined };

export const Route = createFileRoute("/_authenticated/people")({
  validateSearch: (search: Record<string, unknown>): PeopleSearch => {
    const q = typeof search["q"] === "string" && search["q"] !== "" ? search["q"] : undefined;
    const page =
      typeof search["page"] === "number" && search["page"] >= 1
        ? Math.floor(search["page"])
        : undefined;
    const out: PeopleSearch = {};
    if (q !== undefined) out.q = q;
    if (page !== undefined) out.page = page;
    return out;
  },
  loaderDeps: ({ search }) => ({ q: search.q, page: search.page }),
  loader: async ({ context, deps: search }) => {
    const q = search.q ?? "";
    const page = search.page ?? 1;
    await context.queryClient.ensureQueryData({
      queryKey: ["people", q, page],
      queryFn: () => listPeople({ data: { search: q, page: page - 1, pageSize: 25 } }),
    });
  },
  errorComponent: () => (
    <div className="page-shell">
      <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
        Could not load the registry. Please try again.
      </p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="page-shell">
      <p className="text-sm text-muted-foreground">Nothing here.</p>
    </div>
  ),
  head: () => ({
    meta: [
      { title: "People Registry" },
      { name: "description", content: "Browse and manage personal information entries." },
      { property: "og:title", content: "People Registry" },
      { property: "og:description", content: "Browse and manage personal information entries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PeoplePage,
});

function PeoplePage() {
  const routeSearch = Route.useSearch() as PeopleSearch;
  const q = routeSearch.q ?? "";
  const page = routeSearch.page ?? 1;
  const navigate = useNavigate();
  const { canDelete } = useRecordPermissions();
  const pathname = useLocation({ select: (location) => location.pathname });
  const canDeleteProfile = canDeleteProfiles(pathname, canDelete);
  const queryClient = useQueryClient();
  const fetchPeople = useServerFn(listPeople);
  const removePerson = useServerFn(deletePerson);

  const { data } = useSuspenseQuery({
    queryKey: ["people", q, page],
    queryFn: () => fetchPeople({ data: { search: q, page: page - 1, pageSize: 25 } }),
  });

  const [searchInput, setSearchInput] = useState(q);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PersonRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  function goToPage(next: number) {
    navigate({
      to: "/people",
      search: { q: q || undefined, page: next === 1 ? undefined : next },
    });
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    navigate({ to: "/people", search: { q: searchInput || undefined, page: undefined } });
  }

  async function handleDelete(id: string) {
    if (!canDeleteProfile) return;
    if (!window.confirm("Delete this person and all attached files? This cannot be undone.")) return;
    setDeleting(true);
    try {
      await removePerson({ data: { id } });
      await Promise.all(personRefreshKeys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      toast.success("Entry deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the entry");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="flex-1">
        <div className="page-shell">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">People</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {data.total.toLocaleString()} {data.total === 1 ? "record" : "records"} in the registry
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing(null);
            setDialogOpen(true);
          }}
        >
          + Add person
        </Button>
      </div>

      <form onSubmit={submitSearch} className="mt-6 flex flex-wrap gap-2">
        <input
          className="field-input max-w-sm"
          placeholder="Search name, email, phone, or ID Number (NIRA)…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <Button variant="secondary" type="submit">
          Search
        </Button>
        {q && (
          <Button
            variant="ghost"
            type="button"
            onClick={() => {
              setSearchInput("");
              navigate({ to: "/people", search: {} });
            }}
          >
            Clear
          </Button>
        )}
      </form>

      <div className="mt-5 overflow-x-auto rounded-xl border border-border bg-card">
        {data.rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            {q
              ? "No records match your search."
              : "No people yet. Add the first entry with the button above."}
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3">Photo</th>
                <th className="px-4 py-3">First Name</th>
                <th className="px-4 py-3">Middle Name</th>
                <th className="px-4 py-3">Last Name</th>
                <th className="px-4 py-3">Person status</th>
                <th className="hidden px-4 py-3 md:table-cell">Date of birth</th>
                <th className="px-4 py-3">Age</th>
                <th className="hidden px-4 py-3 sm:table-cell">Phone</th>
                <th className="hidden px-4 py-3 lg:table-cell">ID Number (NIRA)</th>
                <th className="px-4 py-3">Renewal alerts</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row: PersonRow) => (
                <tr
                  key={row.id}
                  className="border-b border-border/70 last:border-0 hover:bg-muted/50"
                >
                  <td className="px-4 py-3">
                    <PersonPhoto path={row.photo_path} name={row.full_name} size="sm" wantedLevel={row.wanted_level} />
                  </td>
                  <td className="px-4 py-3 font-medium">
                    <Link
                      to="/people/$id"
                      params={{ id: row.id }}
                      className="hover:text-primary"
                    >
                      <span className="hover:underline">{row.first_name ?? "—"}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {row.middle_name ?? "—"}
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {row.last_name ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{personStatusLabel(row.person_status)}</td>
                  <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">
                    {formatDate(row.date_of_birth)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                    {personAge(row.date_of_birth, row.date_of_death) ?? "Not set"}
                    {row.date_of_death && personAge(row.date_of_birth, row.date_of_death) !== null && " at death"}
                  </td>
                  <td className="hidden px-4 py-3 text-muted-foreground sm:table-cell">
                    {formatProfilePhone(row.phone) || "—"}
                  </td>
                  <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">
                    {row.national_id ?? "—"}
                  </td>
                  <td className="min-w-44 px-4 py-3"><PersonIdentificationAlerts person={row} /></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setEditing(row);
                          setDialogOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      {canDeleteProfile && <Button
                        variant="destructive"
                        disabled={deleting}
                        onClick={() => handleDelete(row.id)}
                      >
                        Delete
                      </Button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>
          Page {data.page + 1} of {totalPages}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" disabled={data.page === 0} onClick={() => goToPage(data.page)}>
            ← Previous
          </Button>
          <Button
            variant="outline"
            disabled={data.page + 1 >= totalPages}
            onClick={() => goToPage(data.page + 2)}
          >
            Next →
          </Button>
        </div>
      </div>

      <PersonForm open={dialogOpen} person={editing} onClose={() => setDialogOpen(false)} />
        </div>
      </main>
    </div>
  );
}

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
