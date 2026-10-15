import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function AppHeader() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <header className="border-b border-border bg-card">
      <div className="page-shell flex items-center gap-8 py-4">
        <Link to="/people" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
            PR
          </span>
          <span className="text-base font-bold tracking-tight">People Registry</span>
        </Link>
        <nav className="flex items-center gap-5 text-sm font-medium">
          <Link
            to="/welcome"
            className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
          >
            Welcome
          </Link>
          <Link
            to="/people"
            className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
          >
            Registry
          </Link>
          <Link
            to="/cases"
            className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
          >
            Cases
          </Link>
          <Link
            to="/search"
            className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
          >
            Search
          </Link>
          <Link
            to="/court-dashboard"
            className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
          >
            Courts dashboard
          </Link>
          <Link
            to="/explore"
            className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
          >
            Public page
          </Link>
          <Link
            to="/staff"
            className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
          >
            Staff
          </Link>
        </nav>
        <button
          type="button"
          onClick={signOut}
          className="ml-auto text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Sign out
        </button>
      </div>
    </header>
  );
}
