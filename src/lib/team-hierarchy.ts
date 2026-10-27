// Shared browser-safe helpers for the employee reporting hierarchy and
// delegated access control. The database enforces the same rules; these
// helpers keep the UI consistent with them.

export type TeamRole = "admin" | "manager" | "supervisor" | "employee";

export const TEAM_ROLE_LEVEL: Record<TeamRole, number> = {
  admin: 4,
  manager: 3,
  supervisor: 2,
  employee: 1,
};

export function teamRoleLabel(role: TeamRole): string {
  return role === "admin" ? "Administrator" : role === "manager" ? "Manager" : role === "supervisor" ? "Supervisor" : "Employee";
}

// A manager may only ever restrict users below their own level.
export function canManageRole(actor: TeamRole, target: TeamRole): boolean {
  return TEAM_ROLE_LEVEL[actor] > TEAM_ROLE_LEVEL[target];
}

export type TeamMember = {
  userId: string;
  name: string;
  email: string;
  role: TeamRole;
  employeeId: string | null;
  department: string | null;
  managerId: string | null;
  supervisorId: string | null;
  schedule: string | null;
};

export type HierarchyNode = { member: TeamMember; children: HierarchyNode[] };

// Administrator -> Manager -> Supervisor -> Employee. Employees attach to
// their supervisor, supervisors to their manager; anyone without a valid
// parent in the list is surfaced at the top so nobody disappears.
export function buildHierarchyTree(members: TeamMember[]): HierarchyNode[] {
  const nodes = new Map<string, HierarchyNode>();
  for (const member of members) nodes.set(member.userId, { member, children: [] });
  const roots: HierarchyNode[] = [];
  for (const node of nodes.values()) {
    const { member } = node;
    const parentId = member.role === "employee" ? member.supervisorId : member.role === "supervisor" ? member.managerId : null;
    const parent = parentId ? nodes.get(parentId) : undefined;
    if (parent && parent.member.userId !== member.userId) parent.children.push(node);
    else roots.push(node);
  }
  const byName = (a: HierarchyNode, b: HierarchyNode) => a.member.name.localeCompare(b.member.name);
  roots.sort(byName);
  for (const node of nodes.values()) node.children.sort(byName);
  return roots;
}

export type RestrictionType = "suspend" | "page" | "privilege" | "schedule";

export const RESTRICTION_TYPES: RestrictionType[] = ["suspend", "page", "privilege", "schedule"];

export const RESTRICTION_PRIVILEGES = ["download", "edit", "delete", "issue"] as const;
export type RestrictionPrivilege = (typeof RESTRICTION_PRIVILEGES)[number];

export type AccessRestriction = {
  id: string;
  targetUserId: string;
  restrictionType: RestrictionType;
  value: string | null;
  reason: string;
  startsAt: string;
  endsAt: string | null;
  createdBy: string;
  createdByName: string;
  createdAt: string;
  revokedBy: string | null;
  revokedAt: string | null;
};

// Active means: not revoked, started, and not expired. A null end date
// means the restriction stands until manually removed.
export function isRestrictionActive(r: AccessRestriction, now: Date = new Date()): boolean {
  if (r.revokedAt) return false;
  if (new Date(r.startsAt).getTime() > now.getTime()) return false;
  if (r.endsAt && new Date(r.endsAt).getTime() <= now.getTime()) return false;
  return true;
}

export function isPathRestricted(path: string, restrictions: AccessRestriction[], now: Date = new Date()): boolean {
  return restrictions.some(
    (r) => r.restrictionType === "page" && r.value && isRestrictionActive(r, now) && (path === r.value || path.startsWith(`${r.value}/`)),
  );
}

export function isSuspended(restrictions: AccessRestriction[], now: Date = new Date()): boolean {
  return restrictions.some((r) => r.restrictionType === "suspend" && isRestrictionActive(r, now));
}

export function restrictedPrivileges(restrictions: AccessRestriction[], now: Date = new Date()): RestrictionPrivilege[] {
  return restrictions
    .filter((r) => r.restrictionType === "privilege" && isRestrictionActive(r, now))
    .map((r) => r.value)
    .filter((v): v is RestrictionPrivilege => RESTRICTION_PRIVILEGES.includes(v as RestrictionPrivilege));
}

export function restrictionSummary(r: AccessRestriction): string {
  if (r.restrictionType === "suspend") return "Account suspended";
  if (r.restrictionType === "page") return `Page restricted: ${r.value ?? ""}`;
  if (r.restrictionType === "privilege") return `Privilege removed: ${r.value ?? ""}`;
  return "Schedule adjusted";
}
