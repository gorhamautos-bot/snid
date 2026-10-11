import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Registry Home — People Registry" },
      { name: "description", content: "Personal records, family relationships and case tracking in People Registry." },
      { property: "og:title", content: "Registry Home — People Registry" },
      { property: "og:description", content: "Personal records, family relationships and case tracking in People Registry." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/people" });
  },
});
