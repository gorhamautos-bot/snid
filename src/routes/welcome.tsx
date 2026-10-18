import { createFileRoute, Link } from "@tanstack/react-router";
import { AppHeader } from "@/components/app-header";

export const Route = createFileRoute("/welcome")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Welcome — People Registry" },
      {
        name: "description",
        content:
          "Welcome to People Registry — how the app works and where to start with records, cases, courts and documents.",
      },
      { property: "og:title", content: "Welcome — People Registry" },
      {
        property: "og:description",
        content:
          "Welcome to People Registry — how the app works and where to start with records, cases, courts and documents.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WelcomePage,
});

const STEPS = [
  {
    n: "1",
    title: "Add people",
    body: "Open the registry and add each person — names, dates, contact details, address, family links, wanted level and a profile picture.",
    to: "/people",
    cta: "Open the registry",
  },
  {
    n: "2",
    title: "Record criminal cases",
    body: "On a person's page, add criminal records with court name, case number, case status and the sentence date, and attach documents to each record.",
    to: "/people",
    cta: "Go to people",
  },
  {
    n: "3",
    title: "Track cases and documents",
    body: "Follow every case on the Cases page — updates, notes, court papers and expiry alerts — and close a case with a reason when it ends.",
    to: "/cases",
    cta: "View cases",
  },
  {
    n: "4",
    title: "Watch the courts",
    body: "The courts dashboard lets you manage your court list and groups pending, open and closed cases per court, with documents listed by expiry date.",
    to: "/court-dashboard",
    cta: "Open dashboard",
  },
];

const WHATS_INSIDE = [
  "Full personal records with profile pictures and wanted levels",
  "Family links — father, mother, daughter, son, wife or husband, with marriage and divorce dates",
  "Criminal records with court names, case numbers and colored case status",
  "Documents with type, date, expiry and case status",
  "Case timelines, notes and printable case summaries",
  "Search people, cases and documents from one place",
];

function WelcomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader />
      <main className="flex-1">
        <section className="border-b border-border bg-card">
          <div className="page-shell py-14 sm:py-20">
            <div className="max-w-2xl">
              <span className="inline-block rounded-full bg-secondary px-3 py-1 text-xs font-semibold uppercase tracking-wide text-secondary-foreground">
                Welcome
              </span>
              <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl">
                Welcome to SNID Registry
              </h1>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
                This is your records office on the web. Keep every person's details, criminal cases
                and court documents together — searchable, dated and ready to print.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/people"
                  className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Get started — open the registry
                </Link>
                <Link
                  to="/cases"
                  className="inline-flex items-center justify-center rounded-lg border border-input bg-card px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-secondary"
                >
                  See the cases page
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="page-shell py-12">
          <h2 className="text-xl font-bold tracking-tight">Getting started</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Four steps to have your records working for you.
          </p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-xl border border-border bg-card p-6">
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {s.n}
                  </span>
                  <h3 className="text-base font-bold tracking-tight">{s.title}</h3>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{s.body}</p>
                <Link
                  to={s.to}
                  className="mt-4 inline-block text-sm font-semibold text-primary hover:underline"
                >
                  {s.cta} →
                </Link>
              </div>
            ))}
          </div>
        </section>

        <section className="page-shell pb-16">
          <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
            <h2 className="text-xl font-bold tracking-tight">What's inside</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {WHATS_INSIDE.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"
                  />
                  <span className="text-muted-foreground">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <footer className="border-t border-border bg-card">
        <div className="page-shell py-6 text-sm text-muted-foreground">
          This website is for government use only. Public access is available; please visit the{" "}
          <Link to="/explore" className="font-semibold text-primary hover:underline">
            Public Page
          </Link>{" "}
          for information.
        </div>
      </footer>
    </div>
  );
}
