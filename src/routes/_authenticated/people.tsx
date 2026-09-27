import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/people")({
  component: PeoplePage,
  head: () => ({
    meta: [
      { title: "People Registry" },
      { name: "description", content: "Browse and manage personal information entries." },
    ],
  }),
});
