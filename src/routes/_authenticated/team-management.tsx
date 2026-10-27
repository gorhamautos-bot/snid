import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui-bits";
import { createTeamMember, getTeamOverview, restoreAccess, restrictAccess, saveTeamAssignment } from "@/lib/team.functions";
import {
  buildHierarchyTree,
  isRestrictionActive,
  restrictionSummary,
  teamRoleLabel,
  RESTRICTION_PRIVILEGES,
  type AccessRestriction,
  type HierarchyNode,
  type RestrictionType,
  type TeamMember,
} from "@/lib/team-hierarchy";

const RESTRICTABLE_PAGES = [
  { path: "/people", label: "Registry" },
  { path: "/cases", label: "Cases" },
  { path: "/search", label: "Search" },
  { path: "/court-dashboard", label: "Courts dashboard" },
  { path: "/renewals", label: "Renewals" },
  { path: "/fines-collection", label: "Fines collection" },
  { path: "/ticket-templates", label: "Ticket templates" },
  { path: "/courts", label: "Courts" },
  { path: "/family-events", label: "Family events" },
  { path: "/team-management", label: "Team management" },
];

export const Route = createFileRoute("/_authenticated/team-management")({
  head: () => ({
    meta: [
      { title: "Team Management & Access Control — People Registry" },
      { name: "description", content: "Reporting hierarchy and delegated access control for registry staff." },
      { property: "og:title", content: "Team Management & Access Control — People Registry" },
      { property: "og:description", content: "Reporting hierarchy and delegated access control for registry staff." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TeamManagementPage,
});

function TeamManagementPage() {
  const queryClient = useQueryClient();
  const fetchOverview = useServerFn(getTeamOverview);
  const { data, isLoading, error } = useQuery({ queryKey: ["team-overview"], queryFn: () => fetchOverview() });
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const overview = data ?? null;
  const members = useMemo(() => overview?.members ?? [], [overview]);

  // Scope the visible tree: admins see everything, managers their own
  // subtree, supervisors their direct employees.
  const visibleMembers = useMemo(() => {
    if (!overview) return [];
    if (overview.myRole === "admin") return members;
    if (overview.myRole === "manager") {
      const mySupervisors = new Set(members.filter((m) => m.role === "supervisor" && m.managerId === overview.myUserId).map((m) => m.userId));
      return members.filter(
        (m) => m.userId === overview.myUserId || mySupervisors.has(m.userId) || (m.supervisorId !== null && mySupervisors.has(m.supervisorId)),
      );
    }
    if (overview.myRole === "supervisor") {
      return members.filter((m) => m.userId === overview.myUserId || m.supervisorId === overview.myUserId);
    }
    return members.filter((m) => m.userId === overview.myUserId);
  }, [overview, members]);

  const tree = useMemo(() => buildHierarchyTree(visibleMembers), [visibleMembers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return visibleMembers;
    return visibleMembers.filter(
      (m) => m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q) || (m.employeeId ?? "").toLowerCase().includes(q),
    );
  }, [visibleMembers, search]);

  const selected = members.find((m) => m.userId === selectedId) ?? null;
  const selectedRestrictions = (overview?.restrictions ?? []).filter((r) => r.targetUserId === selectedId);
  const canManageSelected = Boolean(selected && overview?.manageable.includes(selected.userId));

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ["team-overview"] });
  }

  if (isLoading)
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="page-shell py-10 text-sm text-muted-foreground">Loading team…</div>
      </div>
    );
  if (error || !overview)
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="page-shell py-10 text-sm text-destructive">Could not load the team overview.</div>
      </div>
    );

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <div className="page-shell space-y-6 py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Team Management &amp; Access Control</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Reporting hierarchy: Administrator → Manager → Supervisor → Employee. You can manage only the people inside your own
          reporting line.
        </p>
      </div>

      {overview.myRole === "admin" && <AddMemberForm onChanged={refresh} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section className="rounded-xl border border-border bg-card p-4">
          <input
            className="field-input mb-3"
            placeholder="Search team members by name, email or employee ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search team members"
          />
          {search.trim() ? (
            <ul className="space-y-1">
              {filtered.length === 0 && <li className="text-sm text-muted-foreground">No team members match.</li>}
              {filtered.map((m) => (
                <li key={m.userId}>
                  <MemberRow member={m} selected={selectedId === m.userId} onSelect={() => setSelectedId(m.userId)} />
                </li>
              ))}
            </ul>
          ) : tree.length === 0 ? (
            <p className="text-sm text-muted-foreground">No team members in your reporting line yet.</p>
          ) : (
            <ul className="space-y-1">
              {tree.map((node) => (
                <TreeNode key={node.member.userId} node={node} depth={0} selectedId={selectedId} onSelect={setSelectedId} />
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-border bg-card p-4">
          {!selected ? (
            <p className="text-sm text-muted-foreground">Select a team member to view their assignment, permissions and restrictions.</p>
          ) : (
            <MemberPanel
              member={selected}
              restrictions={selectedRestrictions}
              allMembers={members}
              canManage={canManageSelected}
              isAdmin={overview.myRole === "admin"}
              onChanged={refresh}
            />
          )}
        </section>
      </div>
      </div>
    </div>
  );
}

function AddMemberForm({ onChanged }: { onChanged: () => void }) {
  const runCreate = useServerFn(createTeamMember);
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [badgeNumber, setBadgeNumber] = useState("");
  const [role, setRole] = useState<"admin" | "manager" | "supervisor" | "employee">("employee");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await runCreate({
        data: { fullName: fullName.trim(), email: email.trim(), password, badgeNumber: badgeNumber.trim() || null, role },
      });
      toast.success(`${fullName.trim()} added to the team — select them below to set their assignment`);
      setFullName("");
      setEmail("");
      setPassword("");
      setBadgeNumber("");
      setRole("employee");
      setOpen(false);
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add the team member");
    } finally {
      setBusy(false);
    }
  }

  if (!open)
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        + Add team member
      </Button>
    );

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Add team member (administrators only)</h2>
      <p className="text-xs text-muted-foreground">
        Creates their staff sign-in account. After adding, select the person in the tree to set their employee ID, department and
        reporting line.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="field-label" htmlFor="am-name">Full name</label>
          <input id="am-name" className="field-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div>
          <label className="field-label" htmlFor="am-email">Email</label>
          <input id="am-email" type="email" className="field-input" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label className="field-label" htmlFor="am-pass">Temporary password</label>
          <input
            id="am-pass"
            type="password"
            className="field-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />
        </div>
        <div>
          <label className="field-label" htmlFor="am-badge">Badge number (optional)</label>
          <input id="am-badge" className="field-input" value={badgeNumber} onChange={(e) => setBadgeNumber(e.target.value)} />
        </div>
        <div>
          <label className="field-label" htmlFor="am-role">Role</label>
          <select id="am-role" className="field-input" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
            <option value="employee">Employee</option>
            <option value="supervisor">Supervisor</option>
            <option value="manager">Manager</option>
            <option value="admin">Administrator</option>
          </select>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          Create account
        </Button>
        <Button variant="outline" type="button" disabled={busy} onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function MemberRow({ member, selected, onSelect }: { member: TeamMember; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
        selected ? "bg-secondary" : "hover:bg-secondary/60"
      }`}
    >
      <span className="min-w-0">
        <span className="block truncate font-medium">{member.name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {member.employeeId ? `${member.employeeId} · ` : ""}
          {member.department ?? "No department"}
        </span>
      </span>
      <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">{teamRoleLabel(member.role)}</span>
    </button>
  );
}

function TreeNode({
  node,
  depth,
  selectedId,
  onSelect,
}: {
  node: HierarchyNode;
  depth: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(true);
  return (
    <li>
      <div className="flex items-center gap-1" style={{ paddingLeft: depth * 16 }}>
        {node.children.length > 0 ? (
          <button
            type="button"
            aria-label={open ? "Collapse" : "Expand"}
            className="w-5 text-muted-foreground hover:text-foreground"
            onClick={() => setOpen(!open)}
          >
            {open ? "▾" : "▸"}
          </button>
        ) : (
          <span className="w-5" />
        )}
        <div className="min-w-0 flex-1">
          <MemberRow member={node.member} selected={selectedId === node.member.userId} onSelect={() => onSelect(node.member.userId)} />
        </div>
      </div>
      {open && node.children.length > 0 && (
        <ul className="space-y-1">
          {node.children.map((child) => (
            <TreeNode key={child.member.userId} node={child} depth={depth + 1} selectedId={selectedId} onSelect={onSelect} />
          ))}
        </ul>
      )}
    </li>
  );
}

function MemberPanel({
  member,
  restrictions,
  allMembers,
  canManage,
  isAdmin,
  onChanged,
}: {
  member: TeamMember;
  restrictions: AccessRestriction[];
  allMembers: TeamMember[];
  canManage: boolean;
  isAdmin: boolean;
  onChanged: () => void;
}) {
  const runRestrict = useServerFn(restrictAccess);
  const runRestore = useServerFn(restoreAccess);
  const runAssign = useServerFn(saveTeamAssignment);

  const [type, setType] = useState<RestrictionType>("suspend");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [busy, setBusy] = useState(false);

  const [employeeId, setEmployeeId] = useState(member.employeeId ?? "");
  const [department, setDepartment] = useState(member.department ?? "");
  const [managerId, setManagerId] = useState(member.managerId ?? "");
  const [supervisorId, setSupervisorId] = useState(member.supervisorId ?? "");
  const [schedule, setSchedule] = useState(member.schedule ?? "");

  const managers = allMembers.filter((m) => m.role === "manager");
  const supervisors = allMembers.filter((m) => m.role === "supervisor" && (!managerId || m.managerId === managerId));
  const active = restrictions.filter((r) => isRestrictionActive(r));
  const needsValue = type === "page" || type === "privilege";

  async function submitRestriction(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) {
      toast.error("A reason is required for every access restriction");
      return;
    }
    setBusy(true);
    try {
      await runRestrict({
        data: {
          targetUserId: member.userId,
          restrictionType: type,
          value: needsValue || type === "schedule" ? value || null : null,
          reason: reason.trim(),
          startsAt: startsAt ? new Date(startsAt).toISOString() : null,
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
        },
      });
      toast.success("Restriction saved");
      setReason("");
      setValue("");
      setStartsAt("");
      setEndsAt("");
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the restriction");
    } finally {
      setBusy(false);
    }
  }

  async function restore(id: string) {
    setBusy(true);
    try {
      await runRestore({ data: { restrictionId: id } });
      toast.success("Access restored");
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not restore access");
    } finally {
      setBusy(false);
    }
  }

  async function saveAssignment(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await runAssign({
        data: {
          userId: member.userId,
          employeeId: employeeId.trim(),
          department: department.trim(),
          managerId: managerId || null,
          supervisorId: supervisorId || null,
          schedule: schedule.trim() || null,
        },
      });
      toast.success("Assignment saved");
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save the assignment");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">{member.name}</h2>
        <p className="text-sm text-muted-foreground">
          {teamRoleLabel(member.role)}
          {member.employeeId ? ` · ID ${member.employeeId}` : ""}
          {member.department ? ` · ${member.department}` : ""}
        </p>
        {member.schedule && <p className="mt-1 text-xs text-muted-foreground">Schedule: {member.schedule}</p>}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">Current restrictions</h3>
        {active.length === 0 ? (
          <p className="text-sm text-muted-foreground">No active restrictions — full access within their role.</p>
        ) : (
          <ul className="space-y-2">
            {active.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-2 rounded-lg border border-border p-2 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium">{restrictionSummary(r)}</span>
                  <span className="block text-xs text-muted-foreground">
                    {r.reason} · by {r.createdByName} · {r.endsAt ? `until ${new Date(r.endsAt).toLocaleString()}` : "until manually removed"}
                  </span>
                </span>
                {canManage && (
                  <Button variant="outline" disabled={busy} onClick={() => restore(r.id)}>
                    Restore access
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {canManage && (
        <form onSubmit={submitRestriction} className="space-y-3 rounded-lg border border-border p-3">
          <h3 className="text-sm font-semibold">Restrict access</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="tm-type">Restriction</label>
              <select
                id="tm-type"
                className="field-input"
                value={type}
                onChange={(e) => {
                  setType(e.target.value as RestrictionType);
                  setValue("");
                }}
              >
                <option value="suspend">Suspend account</option>
                <option value="page">Restrict a page</option>
                <option value="privilege">Remove a privilege</option>
                <option value="schedule">Adjust schedule</option>
              </select>
            </div>
            {type === "page" && (
              <div>
                <label className="field-label" htmlFor="tm-page">Page</label>
                <select id="tm-page" className="field-input" value={value} onChange={(e) => setValue(e.target.value)} required>
                  <option value="">Select a page</option>
                  {RESTRICTABLE_PAGES.map((p) => (
                    <option key={p.path} value={p.path}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {type === "privilege" && (
              <div>
                <label className="field-label" htmlFor="tm-priv">Privilege</label>
                <select id="tm-priv" className="field-input" value={value} onChange={(e) => setValue(e.target.value)} required>
                  <option value="">Select a privilege</option>
                  {RESTRICTION_PRIVILEGES.map((p) => (
                    <option key={p} value={p}>
                      {p === "issue" ? "Issue new records" : p[0]!.toUpperCase() + p.slice(1)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {type === "schedule" && (
              <div>
                <label className="field-label" htmlFor="tm-sched">New working hours</label>
                <input
                  id="tm-sched"
                  className="field-input"
                  placeholder="e.g. Mon–Fri 08:00–16:00"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  required
                />
              </div>
            )}
            <div>
              <label className="field-label" htmlFor="tm-start">Start date</label>
              <input
                id="tm-start"
                type="datetime-local"
                className="field-input"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="tm-end">End date (blank = until removed)</label>
              <input id="tm-end" type="datetime-local" className="field-input" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="tm-reason">Reason (required)</label>
            <textarea
              id="tm-reason"
              className="field-input"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              {type === "suspend" ? "Suspend account" : "Save changes"}
            </Button>
          </div>
        </form>
      )}

      {isAdmin && (
        <form onSubmit={saveAssignment} className="space-y-3 rounded-lg border border-border p-3">
          <h3 className="text-sm font-semibold">Assignment (administrators only)</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="tm-eid">Employee ID</label>
              <input id="tm-eid" className="field-input" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} required />
            </div>
            <div>
              <label className="field-label" htmlFor="tm-dept">Department</label>
              <input id="tm-dept" className="field-input" value={department} onChange={(e) => setDepartment(e.target.value)} required />
            </div>
            {(member.role === "supervisor" || member.role === "employee") && (
              <div>
                <label className="field-label" htmlFor="tm-mgr">Manager</label>
                <select
                  id="tm-mgr"
                  className="field-input"
                  value={managerId}
                  onChange={(e) => {
                    setManagerId(e.target.value);
                    setSupervisorId("");
                  }}
                  required
                >
                  <option value="">Select a manager</option>
                  {managers.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {member.role === "employee" && (
              <div>
                <label className="field-label" htmlFor="tm-sup">Supervisor</label>
                <select
                  id="tm-sup"
                  className="field-input"
                  value={supervisorId}
                  onChange={(e) => setSupervisorId(e.target.value)}
                  required
                >
                  <option value="">Select a supervisor</option>
                  {supervisors.map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="field-label" htmlFor="tm-schedule">Working schedule</label>
              <input
                id="tm-schedule"
                className="field-input"
                placeholder="e.g. Mon–Fri 08:00–16:00"
                value={schedule}
                onChange={(e) => setSchedule(e.target.value)}
              />
            </div>
          </div>
          <Button type="submit" disabled={busy}>
            Save assignment
          </Button>
        </form>
      )}

      <div>
        <h3 className="mb-2 text-sm font-semibold">Restriction history</h3>
        {restrictions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No restrictions have ever been applied.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {restrictions.map((r) => (
              <li key={r.id} className="rounded-lg border border-border p-2">
                <span className="font-medium">{restrictionSummary(r)}</span>
                <span className="block text-xs text-muted-foreground">
                  {r.reason} · by {r.createdByName} on {new Date(r.createdAt).toLocaleString()}
                  {r.endsAt ? ` · ends ${new Date(r.endsAt).toLocaleString()}` : " · until manually removed"}
                  {r.revokedAt ? ` · restored ${new Date(r.revokedAt).toLocaleString()}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
