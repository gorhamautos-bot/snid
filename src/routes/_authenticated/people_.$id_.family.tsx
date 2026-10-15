import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getFamilyTree } from "@/lib/people.functions";
import { AppHeader } from "@/components/app-header";
import { PersonPhoto } from "@/components/person-photo";

type Node = { id: string; full_name: string; photo_path: string | null; wanted_level: number | null; date_of_birth: string | null };

export const Route = createFileRoute("/_authenticated/people_/$id_/family")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData({
      queryKey: ["person", params.id, "tree"],
      queryFn: () => getFamilyTree({ data: { id: params.id } }),
    }),
  head: () => ({
    meta: [
      { title: "Family Tree — People Registry" },
      { name: "description", content: "Parents, spouses, children and grandchildren linked to this person." },
      { property: "og:title", content: "Family Tree — People Registry" },
      { property: "og:description", content: "Parents, spouses, children and grandchildren linked to this person." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: () => (
    <div className="page-shell text-sm text-destructive">Could not load the family tree.</div>
  ),
  component: FamilyTreePage,
});

function PersonCard({ node, highlight }: { node: Node; highlight?: boolean }) {
  return (
    <Link
      to="/people/$id"
      params={{ id: node.id }}
      className={`flex w-44 flex-col items-center gap-2 rounded-xl border bg-card p-3 text-center transition-colors hover:bg-secondary ${
        highlight ? "border-primary ring-2 ring-primary/30" : "border-border"
      }`}
    >
      <PersonPhoto path={node.photo_path} name={node.full_name} size="md" wantedLevel={node.wanted_level} />
      <span className="text-sm font-semibold leading-tight">{node.full_name}</span>
      {node.date_of_birth && <span className="text-xs text-muted-foreground">b. {node.date_of_birth}</span>}
    </Link>
  );
}

function Generation({ label, nodes, children }: { label: string; nodes: Node[]; children?: React.ReactNode }) {
  if (nodes.length === 0 && !children) return null;
  return (
    <section className="flex flex-col items-center gap-3">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</h2>
      <div className="flex flex-wrap justify-center gap-4">
        {children}
        {nodes.map((n) => (
          <PersonCard key={n.id} node={n} />
        ))}
      </div>
    </section>
  );
}

const Connector = () => <div className="mx-auto h-8 w-px bg-border" />;

function FamilyTreePage() {
  const { id } = Route.useParams();
  const fetchTree = useServerFn(getFamilyTree);
  const { data } = useSuspenseQuery({
    queryKey: ["person", id, "tree"],
    queryFn: () => fetchTree({ data: { id } }),
  });
  const empty = !data.parents.length && !data.spouses.length && !data.children.length;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="page-shell flex-1">
        <Link to="/people/$id" params={{ id }} className="text-sm font-medium text-muted-foreground hover:text-foreground">
          ← Back to {data.person.full_name}
        </Link>
        <h1 className="mt-4 text-2xl font-bold tracking-tight">Family tree</h1>
        <div className="mt-8 rounded-xl border border-border bg-card/50 p-6">
          {data.grandparents.length > 0 && (
            <>
              <Generation label="Grandparents" nodes={data.grandparents} />
              <Connector />
            </>
          )}
          {data.parents.length > 0 && (
            <>
              <Generation label="Parents" nodes={data.parents} />
              <Connector />
            </>
          )}
          <Generation label={data.spouses.length ? "Person & spouses" : "Person"} nodes={data.spouses}>
            <PersonCard node={data.person} highlight />
          </Generation>
          {data.children.length > 0 && (
            <>
              <Connector />
              <Generation label="Children" nodes={data.children} />
            </>
          )}
          {data.grandchildren.length > 0 && (
            <>
              <Connector />
              <Generation label="Grandchildren" nodes={data.grandchildren} />
            </>
          )}
          {empty && (
            <p className="mt-6 text-center text-sm text-muted-foreground">
              No family linked yet. Use “Edit details” on the person page to link spouses, children or parents.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
