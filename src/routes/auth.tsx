import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { LockKeyhole, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui-bits";
import somaliPoliceForceAsset from "@/assets/somali-police-force.png.asset.json";

const emblemUrl = somaliPoliceForceAsset.url;

type S = { redirect?: string | undefined; pending?: boolean | undefined };

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): S => ({
    redirect: typeof s["redirect"] === "string" && s["redirect"].startsWith("/") ? s["redirect"] : undefined,
    pending: s["pending"] === true || s["pending"] === "true" ? true : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Staff Sign In — Somali Police Force" },
      { name: "description", content: "Authorized staff sign-in for the Somali Police Force records system." },
      { property: "og:title", content: "Staff Sign In — Somali Police Force" },
      { property: "og:description", content: "Authorized staff sign-in for the Somali Police Force records system." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect, pending } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: redirect ?? "/search" });
      } else {
        const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        setSent(true);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-neutral-800">
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-lg">
          <img
            src={emblemUrl}
            alt="Somali Police Force emblem"
            width={422}
            height={473}
            className="mx-auto h-36 w-auto sm:h-44"
          />
          <p className="mt-6 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            SOMALIA POLICE FORCE
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">Staff sign in</h1>
          <div className="mt-5 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-left">
            <p className="flex items-center gap-2 text-sm font-semibold text-destructive">
              <LockKeyhole className="size-4 shrink-0" aria-hidden="true" /> Restricted system
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Sign in with your staff account to reach the records. Every sign-in is recorded, and
              misuse may lead to disciplinary or legal action.
            </p>
          </div>
          {pending && (
            <p role="alert" className="mt-4 rounded-md bg-secondary p-3 text-sm text-left">
              Your account is waiting for an admin to give you access.{" "}
              <button className="underline" onClick={() => supabase.auth.signOut()}>Sign out</button>
            </p>
          )}
          {sent ? (
            <p className="mt-4 text-sm">Check your email to confirm your account, then sign in. An admin must then give you access.</p>
          ) : (
            <form onSubmit={submit} className="mt-5 space-y-3 text-left">
              <div>
                <label className="field-label" htmlFor="au-email">BADGE NUMBER:</label>
                <input id="au-email" type="email" required className="field-input" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <label className="field-label" htmlFor="au-pass">Password</label>
                <input id="au-pass" type="password" required minLength={8} className="field-input" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              <Button type="submit" disabled={busy} className="mt-2 w-full">
                <ShieldCheck className="size-4" aria-hidden="true" /> {mode === "in" ? "Sign in" : "Create account"}
              </Button>
              <button type="button" className="w-full text-sm text-muted-foreground hover:underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>
                {mode === "in" ? "New staff member? Create an account" : "Have an account? Sign in"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
