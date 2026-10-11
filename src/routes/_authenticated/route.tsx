import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link, useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { ensureProfile } from "@/lib/auth.functions";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const getProfile = useServerFn(ensureProfile);
  const { data: session } = useQuery({
    queryKey: ["me"],
    queryFn: getProfile,
  });

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    router.navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b border-border bg-card">
        <div className="page-shell flex flex-wrap items-center gap-x-8 gap-y-3 py-4">
          <Link to="/people" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              PR
            </span>
            <span className="text-base font-bold tracking-tight">People Registry</span>
          </Link>
          <nav className="flex items-center gap-5 text-sm font-medium">
            <Link
              to="/people"
              className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
            >
              Registry
            </Link>
            {session?.isAdmin && (
              <Link
                to="/admin/users"
                className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
              >
                Employees
              </Link>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {session?.profile?.full_name || session?.profile?.email || ""}
            </span>
            <button
              onClick={handleSignOut}
              className="rounded-lg border border-input bg-card px-3 py-1.5 text-sm font-medium transition-colors hover:bg-secondary"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
