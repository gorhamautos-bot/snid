import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Wallet } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { TicketRegister, ticketRegisterQuery, ticketAccessQuery } from "@/components/ticket-register";
import { emptyTicketFilters } from "@/lib/ticket-search";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/_authenticated/fines-collection")({
  head: () => ({ meta: [
    { title: "Fines collection — SNID" }, { name: "description", content: "Track outstanding traffic fines and record guarded partial or full ticket payments." },
    { property: "og:title", content: "Fines collection — SNID" }, { property: "og:description", content: "Staff fines collection with payment history and outstanding balances." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  loader: async ({ context }) => { await Promise.all([context.queryClient.ensureQueryData(ticketRegisterQuery({ ...emptyTicketFilters, status: "unpaid" })), context.queryClient.ensureQueryData(ticketAccessQuery())]); },
  component: FinesPage,
});
function FinesPage() { return <><AppHeader /><main className="mx-auto max-w-5xl px-4 py-8 sm:px-6"><Button asChild variant="ghost" className="mb-6"><Link to="/court-dashboard"><ArrowLeft className="size-4" />Courts dashboard</Link></Button><h1 className="flex items-center gap-3 text-3xl font-semibold"><Wallet className="size-7 text-primary" />Fines collection</h1><TicketRegister collection /></main></>; }