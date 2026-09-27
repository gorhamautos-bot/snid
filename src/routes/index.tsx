import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "People Registry — Personal Information Manager" },
      {
        name: "description",
        content:
          "A simple registry for personal information entries: add people, attach documents, and manage who has access.",
      },
      { property: "og:title", content: "People Registry — Personal Information Manager" },
      {
        property: "og:description",
        content: "Add, search, and manage personal information entries with secure sign-in.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function Landing() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
      <div className="max-w-xl text-center">
        <span className="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground">
          PR
        </span>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">People Registry</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Keep personal information for everyone you serve in one secure place — names,
          contacts, ID numbers, notes, and their documents.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to="/auth"
            className="inline-flex items-center justify-center rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Sign in to your registry
          </Link>
        </div>
        <ul className="mx-auto mt-12 grid max-w-md gap-3 text-left text-sm text-muted-foreground">
          <li>· Add and edit people with full contact and identity details</li>
          <li>· Attach photos and documents to each record, kept private</li>
          <li>· Search by name, email, phone, or ID number across millions of records</li>
          <li>· Create accounts with passwords for your team; only admins manage access</li>
        </ul>
      </div>
    </div>
  );
}
