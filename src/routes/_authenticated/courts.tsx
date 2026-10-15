import { createFileRoute, redirect } from "@tanstack/react-router";

// The Courts page was merged into the Court dashboard. Keep the old address working.
export const Route = createFileRoute("/_authenticated/courts")({
  beforeLoad: () => {
    throw redirect({ to: "/court-dashboard" });
  },
});
