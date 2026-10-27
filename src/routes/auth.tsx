import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui-bits";

type S = { redirect?: string | undefined; pending?: boolean | undefined; suspended?: boolean | undefined; restricted?: boolean | undefined };

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): S => ({
    redirect: typeof s["redirect"] === "string" && s["redirect"].startsWith("/") ? s["redirect"] : undefined,
    pending: s["pending"] === true || s["pending"] === "true" ? true : undefined,
    suspended: s["suspended"] === true || s["suspended"] === "true" ? true : undefined,
    restricted: s["restricted"] === true || s["restricted"] === "true" ? true : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Staff Sign In — People Registry" },
      { name: "description", content: "Staff sign-in for the People Registry." },
      { property: "og:title", content: "Staff Sign In — People Registry" },
      { property: "og:description", content: "Staff sign-in for the People Registry." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const { redirect, pending, suspended, restricted } = Route.useSearch();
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
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6">
        <h1 className="text-xl font-bold tracking-tight">People Registry — staff</h1>
        {pending && (
          <p role="alert" className="mt-3 rounded-md bg-secondary p-3 text-sm">
            Your account is waiting for an admin to give you access.{" "}
            <button className="underline" onClick={() => supabase.auth.signOut()}>Sign out</button>
          </p>
        )}
        {suspended && (
          <p role="alert" className="mt-3 rounded-md bg-secondary p-3 text-sm">
            Your account access has been suspended by your manager or supervisor. Contact your administrator to restore it.{" "}
            <button className="underline" onClick={() => supabase.auth.signOut()}>Sign out</button>
          </p>
        )}
        {restricted && (
          <p role="alert" className="mt-3 rounded-md bg-secondary p-3 text-sm">
            Your access to that page has been restricted. Contact your manager or administrator.{" "}
            <button className="underline" onClick={() => supabase.auth.signOut()}>Sign out</button>
          </p>
        )}
        {sent ? (
          <p className="mt-4 text-sm">Check your email to confirm your account, then sign in. An admin must then give you access.</p>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <div>
              <label className="field-label" htmlFor="au-email">Email</label>
              <input id="au-email" type="email" required className="field-input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div>
              <label className="field-label" htmlFor="au-pass">Password</label>
              <input id="au-pass" type="password" required minLength={8} className="field-input" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" disabled={busy} className="w-full">{mode === "in" ? "Sign in" : "Create account"}</Button>
            <button type="button" className="w-full text-sm text-muted-foreground hover:underline" onClick={() => setMode(mode === "in" ? "up" : "in")}>
              {mode === "in" ? "New staff member? Create an account" : "Have an account? Sign in"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
