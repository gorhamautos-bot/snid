import { createFileRoute, redirect } from "@tanstack/react-router";

// The Courts page was merged into Cases & courts. Keep the old address working.
export const Route = createFileRoute("/_authenticated/courts")({
  beforeLoad: () => {
    throw redirect({ to: "/cases", search: { tab: "courts" } });
  },
});
