import { createFileRoute, redirect } from "@tanstack/react-router";

// The Courts page was merged into the Court dashboard. Keep the old address working.
export const Route = createFileRoute("/_authenticated/courts")({
  head: () => ({ meta: [
    { title: "Courts — SNID Registry" }, { name: "description", content: "Court records and case search in SNID Registry." },
    { property: "og:title", content: "Courts — SNID Registry" }, { property: "og:description", content: "Court records and case search in SNID Registry." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: () => {
    throw redirect({ to: "/court-dashboard" });
  },
});
