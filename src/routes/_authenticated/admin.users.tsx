import { createFileRoute } from '@tanstack/react-router'
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { listAppUsers, createAppUser, type AppUserRow, type UserRoleRow } from "@/lib/admin.functions";
import { ensureProfile } from "@/lib/auth.functions";
import { Button } from "@/components/ui-bits";

export const Route = createFileRoute("/_authenticated/admin/users")({
  component: AdminUsersPage,
  errorComponent: () => (
    <div className="page-shell">
      <p className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
        Could not load accounts. Please try again.
      </p>
    </div>
  ),
  notFoundComponent: () => (
    <div className="page-shell">
      <p className="text-sm text-muted-foreground">Nothing here.</p>
    </div>
  ),
  head: () => ({
    meta: [
      { title: "Accounts — People Registry" },
      { name: "description", content: "Create and review user accounts." },
    ],
  }),
});

function AdminUsersPage() {
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: ["me"], queryFn: ensureProfile });
  const fetchUsers = useServerFn(listAppUsers);
  const addUser = useServerFn(createAppUser);

  const { data } = useQuery({
    queryKey: ["appUsers"],
    queryFn: fetchUsers,
    enabled: me.data?.isAdmin === true,
  });

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  if (me.isLoading) {
    return (
      <div className="page-shell">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    );
  }

  if (!me.data?.isAdmin) {
    return (
      <div className="page-shell">
        <div className="rounded-xl border border-border bg-card p-8 text-center">
          <h1 className="text-lg font-semibold">Admins only</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Only the admin account can manage users.
          </p>
        </div>
      </div>
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await addUser({ data: { email, password, full_name: fullName } });
      await queryClient.invalidateQueries({ queryKey: ["appUsers"] });
      toast.success(`Account created for ${email}`);
      setFullName("");
      setEmail("");
      setPassword("");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not create the account";
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  const users = (data?.users ?? []) as AppUserRow[];
  const roles = (data?.roles ?? []) as UserRoleRow[];

  return (
    <div className="page-shell">
      <h1 className="text-2xl font-bold tracking-tight">Accounts</h1>
      <p className="mt-0.5 text-sm text-muted-foreground">
        Create sign-in accounts with a password and review who has access.
      </p>

      <form onSubmit={handleCreate} className="mt-6 grid gap-4 rounded-xl border border-border bg-card p-5 sm:grid-cols-3">
        <div>
          <label className="field-label" htmlFor="nu-name">
            Full name
          </label>
          <input
            id="nu-name"
            className="field-input"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="nu-email">
            Email *
          </label>
          <input
            id="nu-email"
            type="email"
            required
            className="field-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="nu-pass">
            Password * (min 8 characters)
          </label>
          <input
            id="nu-pass"
            type="text"
            required
            minLength={8}
            className="field-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="sm:col-span-3">
          <Button type="submit" disabled={busy}>
            {busy ? "Creating…" : "Create account"}
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">
            New accounts are signed in with the email and password you set — no confirmation
            email needed.
          </p>
        </div>
      </form>

      <div className="mt-8 overflow-hidden rounded-xl border border-border bg-card">
        {users.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">No accounts yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => {
                const role = roles.find((r) => r.user_id === u.id)?.role ?? "user";
                return (
                  <tr key={u.id} className="border-b border-border/70 last:border-0">
                    <td className="px-4 py-3 font-medium">{u.full_name || "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground">{u.email ?? "—"}</td>
                    <td className="px-4 py-3">
                      <span
                        className={
                          role === "admin"
                            ? "rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground"
                            : "rounded-full bg-secondary px-2.5 py-0.5 text-xs font-semibold text-secondary-foreground"
                        }
                      >
                        {role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
