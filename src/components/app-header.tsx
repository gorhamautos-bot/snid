import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export function useVisitorSession() {
  // Signed-out visitors never hit the sign-in screen from the header:
  // staff-only links are hidden and Search opens the public directory.
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setAuthed(Boolean(data.session?.user));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setAuthed(Boolean(session?.user));
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return authed;
}

export function AppHeader() {
  const authed = useVisitorSession();
  return (
    <header className="border-b border-border bg-card">
      <div className="page-shell flex flex-wrap items-center gap-4 py-4">
        <Link to={authed ? "/people" : "/"} className="flex items-center gap-2.5">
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
            to="/wanted"
            className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
          >
            Wanted
          </Link>
          {authed ? (
            <>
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
              <Link
                to="/renewals"
                className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
              >
                Renewals
              </Link>
              <Link
                to="/team-management"
                className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
              >
                Team
              </Link>
              <Link
                to="/wanted-posters"
                className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
              >
                Wanted posters
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/explore"
                className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
              >
                Search
              </Link>
              <Link
                to="/renewals"
                className="text-muted-foreground transition-colors hover:text-foreground [&.active]:text-foreground"
              >
                Renewals
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
