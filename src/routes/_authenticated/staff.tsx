import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { listStaff, setStaffAccess } from "@/lib/staff.functions";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/staff")({
  head: () => ({
    meta: [
      { title: "Staff Access — People Registry" },
      { name: "description", content: "Approve or remove staff access to the registry." },
      { property: "og:title", content: "Staff Access — People Registry" },
      { property: "og:description", content: "Approve or remove staff access to the registry." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StaffPage,
});

function StaffPage() {
  const { isAdmin, userId } = Route.useRouteContext();
  const fetchStaff = useServerFn(listStaff);
  const setAccess = useServerFn(setStaffAccess);
  const qc = useQueryClient();
  const { data = [], isPending } = useQuery({ queryKey: ["staff"], queryFn: () => fetchStaff(), enabled: isAdmin });

  async function change(id: string, grant: boolean) {
    try {
      await setAccess({ data: { id, grant } });
      await qc.invalidateQueries({ queryKey: ["staff"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not change access");
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="page-shell py-8">
        <h1 className="text-2xl font-bold tracking-tight">Staff access</h1>
        {!isAdmin ? (
          <p className="mt-4 text-sm text-muted-foreground">Only admins can manage staff access.</p>
        ) : isPending ? (
          <p className="mt-4 text-sm">Loading…</p>
        ) : (
          <ul className="mt-6 divide-y divide-border rounded-xl border border-border bg-card">
            {data.map((u) => (
              <li key={u.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span>{u.email} <span className="text-muted-foreground">· {u.role === "waiting" ? "Waiting for access" : u.role}</span></span>
                {u.role === "waiting" ? (
                  <Button onClick={() => change(u.id, true)}>Give access</Button>
                ) : u.id !== userId ? (
                  <Button variant="outline" onClick={() => change(u.id, false)}>Remove access</Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
