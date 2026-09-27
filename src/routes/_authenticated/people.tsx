import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import {
  listPeople,
  deletePerson,
  type PersonRow,
} from "@/lib/people.functions";
import { PersonForm } from "@/components/person-form";
import { Button } from "@/components/ui-bits";

function peopleQueryOptions(search: string, page: number) {
  return {
    queryKey: ["people", search, page],
    queryFn: listPeople, // bound via useServerFn in the component
  } as const;
}

export const Route = createFileRoute("/_authenticated/people")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search.q === "string" ? search.q : "",
    page: typeof search.page === "number" && search.page >= 1 ? Math.floor(search.page) : 1,
  }),
  loader: async ({ context, search }) => {
    const fetchPeople = context.fetchPeople;
    await context.queryClient.ensureQueryData({
      queryKey: ["people", search.q, search.page],
      queryFn: () => fetchPeople({ data: { search: search.q, page: search.page - 1, pageSize: 25 } }),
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
    ],
  }),
  component: PeoplePage,
});

function PeoplePage() {
  const routeSearch = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const fetchPeople = useServerFn(listPeople);
  const removePerson = useServerFn(deletePerson);

  const { data } = useSuspenseQuery({
    queryKey: ["people", routeSearch.q, routeSearch.page],
    queryFn: () =>
      fetchPeople({ data: { search: routeSearch.q, page: routeSearch.page - 1, pageSize: 25 } }),
  });

  const [searchInput, setSearchInput] = useState(routeSearch.q);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PersonRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  function goToPage(page: number) {
    navigate({ to: ".", search: { q: routeSearch.q, page }, replace: false });
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    navigate({ to: ".", search: { q: searchInput, page: 1 } });
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this person and all attached files? This cannot be undone.")) return;
    setDeleting(true);
    try {
      await removePerson({ data: { id } });
      await queryClient.invalidateQueries({ queryKey: ["people"] });
      toast.success("Entry deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete the entry");
    } finally {
      setDeleting(false);
    }
  }

  return (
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

      <form onSubmit={submitSearch} className="mt-6 flex gap-2">
        <input
          className="field-input max-w-sm"
          placeholder="Search name, email, phone, or ID number…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <Button variant="secondary" type="submit">
          Search
        </Button>
        {routeSearch.q && (
          <Button
            variant="ghost"
            type="button"
            onClick={() => {
              setSearchInput("");
              navigate({ to: ".", search: { q: "", page: 1 } });
            }}
          >
            Clear
          </Button>
        )}
      </form>

      <div className="mt-5 overflow-hidden rounded-xl border border-border bg-card">
        {data.rows.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            {routeSearch.q
              ? "No records match your search."
              : "No people yet. Add the first entry with the button above."}
          </p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3">Name</th>
                <th className="hidden px-4 py-3 md:table-cell">Email</th>
                <th className="hidden px-4 py-3 sm:table-cell">Phone</th>
                <th className="hidden px-4 py-3 lg:table-cell">ID number</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row: PersonRow) => (
                <tr key={row.id} className="border-b border-border/70 last:border-0 hover:bg-muted/50">
                  <td className="px-4 py-3 font-medium">
                    <Link
                      to="/people/$id"
                      params={{ id: row.id }}
                      className="hover:text-primary hover:underline"
                    >
                      {row.full_name}
                    </Link>
                  </td>
                  <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">
                    {row.email ?? "—"}
                  </td>
                  <td className="hidden px-4 py-3 text-muted-foreground sm:table-cell">
                    {row.phone ?? "—"}
                  </td>
                  <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">
                    {row.national_id ?? "—"}
                  </td>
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
                      <Button variant="destructive" disabled={deleting} onClick={() => handleDelete(row.id)}>
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Page {data.page + 1} of {totalPages}
        </span>
        <div className="flex gap-2">
          <Button variant="outline" disabled={data.page === 0} onClick={() => goToPage(data.page - 1)}>
            ← Previous
          </Button>
          <Button
            variant="outline"
            disabled={data.page + 1 >= totalPages}
            onClick={() => goToPage(data.page + 1)}
          >
            Next →
          </Button>
        </div>
      </div>

      <PersonForm
        open={dialogOpen}
        person={editing}
        onClose={() => setDialogOpen(false)}
      />
    </div>
  );
}
