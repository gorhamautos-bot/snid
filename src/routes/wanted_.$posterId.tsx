import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { supabase } from "@/integrations/supabase/client";
import { PersonPhoto } from "@/components/person-photo";
import { wantedClass, wantedLabel } from "@/lib/wanted";
import { caseStatusBadgeClass } from "@/lib/utils";
import { formatVerifiedDate, posterAge, type PublicWantedPoster } from "@/lib/wanted-posters";
import somaliPoliceForceAsset from "@/assets/somali-police-force.png.asset.json";

export const Route = createFileRoute("/wanted_/$posterId")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Wanted poster — SNID Registry" },
      { name: "description", content: "Officially published wanted person notice with public case details." },
      { property: "og:title", content: "Wanted poster — SNID Registry" },
      { property: "og:description", content: "Officially published wanted person notice with public case details." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WantedPosterPage,
});

function WantedPosterPage() {
  const { posterId } = Route.useParams();
  const [copied, setCopied] = useState(false);

  const { data: poster, isPending, error } = useQuery({
    queryKey: ["public-wanted-poster", posterId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("public_wanted_posters")
        .select("*")
        .eq("id", posterId)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as PublicWantedPoster | null;
    },
  });

  const posterUrl = typeof window !== "undefined" ? window.location.href : "";

  const share = async () => {
    const shareData = {
      title: `Wanted: ${poster?.full_name ?? "person"}`,
      text: `Wanted notice ${poster?.poster_number ?? ""} — ${poster?.full_name ?? ""}`,
      url: posterUrl,
    };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch {
        // Fall through to copy when the share sheet is dismissed.
      }
    }
    await navigator.clipboard.writeText(posterUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card print:hidden">
        <div className="page-shell flex flex-wrap items-center justify-between gap-4 py-4">
          <Link to="/wanted" className="font-semibold text-primary">← Wanted persons</Link>
          <Link to="/explore" className="text-sm text-muted-foreground">Public records</Link>
        </div>
      </header>

      <main className="page-shell py-8">
        {isPending ? (
          <p role="status" className="text-muted-foreground">Loading poster…</p>
        ) : error ? (
          <p role="alert" className="text-destructive">Could not load this poster. Please try again.</p>
        ) : !poster ? (
          <div>
            <h1 className="text-2xl font-bold">Notice not available</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              This wanted notice is not published or has been withdrawn.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-6 flex flex-wrap gap-3 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Print / Download
              </button>
              <button
                type="button"
                onClick={share}
                className="rounded-lg border border-input bg-card px-4 py-2 text-sm font-semibold transition-colors hover:bg-secondary"
              >
                {copied ? "Link copied" : "Share poster"}
              </button>
            </div>

            <article className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-6 sm:p-10 print:max-w-none print:border-0 print:p-0">
              <div className="flex flex-col items-center border-b border-border pb-6 text-center">
                <img src={somaliPoliceForceAsset.url} alt="Somali Police Force emblem" className="h-20 w-20 object-contain" />
                <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  {poster.issuing_department}
                </p>
                <h1 className="mt-1 text-3xl font-extrabold uppercase tracking-tight text-destructive">
                  {poster.category}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">Notice {poster.poster_number}</p>
              </div>

              <div className="flex flex-col items-center gap-6 py-8 sm:flex-row sm:items-start">
                <PersonPhoto path={poster.photo_path} name={poster.full_name ?? "Unknown"} size="md" wantedLevel={poster.wanted_level} />
                <div className="min-w-0 text-center sm:text-left">
                  <h2 className="break-words text-2xl font-bold">{poster.full_name}</h2>
                  <span className={`mt-2 inline-block rounded-md border px-2 py-1 text-xs font-semibold ${wantedClass(poster.wanted_level)}`}>
                    {wantedLabel(poster.wanted_level)}
                  </span>
                  <dl className="mt-4 grid gap-3 text-left sm:grid-cols-2">
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Age</dt>
                      <dd className="mt-0.5 text-sm font-medium">{posterAge(poster) ?? "Unknown"}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">City</dt>
                      <dd className="mt-0.5 text-sm font-medium">{poster.city || "Unknown"}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              <section className="border-t border-border py-6">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Public notice</h3>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{poster.summary}</p>
              </section>

              {(poster.case_numbers ?? []).length > 0 && (
                <section className="border-t border-border py-6">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Case information</h3>
                  <ul className="mt-3 space-y-2">
                    {(poster.case_numbers ?? []).map((caseNumber, i) => (
                      <li key={caseNumber} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="font-medium">{caseNumber}</span>
                        <span className="text-muted-foreground">{poster.offenses?.[i] ?? ""}</span>
                        <span className={caseStatusBadgeClass(poster.case_statuses?.[i] ?? null)}>
                          {poster.case_statuses?.[i] ?? "—"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {(poster.plate_numbers ?? []).length > 0 && (
                <section className="border-t border-border py-6">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Known vehicles</h3>
                  <p className="mt-2 text-sm font-medium">{(poster.plate_numbers ?? []).join(" · ")}</p>
                </section>
              )}

              <div className="flex flex-col items-center gap-4 border-t border-border pt-6 text-center">
                {posterUrl && <QRCodeSVG value={posterUrl} size={112} level="M" />}
                <p className="break-all text-xs text-muted-foreground">{posterUrl}</p>
                <p className="text-xs text-muted-foreground">
                  Information last verified: {formatVerifiedDate(poster.last_verified_at)}
                </p>
              </div>
            </article>
          </>
        )}
      </main>
    </div>
  );
}
