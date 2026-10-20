import { Link, useMatches } from "@tanstack/react-router";
import { useState } from "react";
import { Modal, Button } from "@/components/ui-bits";
import { CourtPersonSearch } from "@/components/court-person-search";

export function AppHeader() {
  const [editing, setEditing] = useState(false);
  const staffPage = useMatches().some((match) => match.routeId.startsWith("/_authenticated"));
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
            search={{ scope: "all", q: "" }}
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
          <Link to="/renewals" className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground">
            Renewals
          </Link>
        </nav>
        {staffPage && <Button variant="outline" onClick={() => setEditing(true)}>Find / edit person</Button>}
      </div>
      <Modal open={editing} title="Find person" onClose={() => setEditing(false)}><CourtPersonSearch /></Modal>
    </header>
  );
}
