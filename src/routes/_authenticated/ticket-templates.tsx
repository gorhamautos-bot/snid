import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { TicketTemplates, ticketTemplatesQuery } from "@/components/ticket-templates";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/_authenticated/ticket-templates")({
  head: () => ({ meta: [
    { title: "Ticket templates — SNID" }, { name: "description", content: "Manage reusable traffic ticket types and fine amounts for Courts dashboard." },
    { property: "og:title", content: "Ticket templates — SNID" }, { property: "og:description", content: "Staff ticket templates for consistent traffic ticket entry." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(ticketTemplatesQuery()),
  component: TemplatesPage,
});
function TemplatesPage() { return <><AppHeader /><main className="mx-auto max-w-4xl px-4 py-8 sm:px-6"><Button asChild variant="ghost" className="mb-6"><Link to="/court-dashboard"><ArrowLeft className="size-4" />Courts dashboard</Link></Button><TicketTemplates /></main></>; }