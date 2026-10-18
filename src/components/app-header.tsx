import { Link } from "@tanstack/react-router";
import { useRecordPermissions } from "@/hooks/use-record-permissions";

export function AppHeader() {
  const { canDelete } = useRecordPermissions();
  return (
    <header className="border-b border-border bg-card">
      <div className="page-shell flex flex-wrap items-center gap-4 py-4">
        <Link to="/people" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
            PR
          </span>
          <span className="text-base font-bold tracking-tight">People Registry</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-5 text-sm font-medium">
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
          {canDelete && <Link to="/approvals" className="text-muted-foreground hover:text-foreground [&.active]:text-foreground">Approvals</Link>}
        </nav>
      </div>
    </header>
  );
}
