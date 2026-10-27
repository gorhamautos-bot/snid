import { describe, expect, it } from "vitest";
import {
  buildHierarchyTree,
  canManageRole,
  isPathRestricted,
  isRestrictionActive,
  isSuspended,
  restrictedPrivileges,
  type AccessRestriction,
  type TeamMember,
} from "./team-hierarchy";

const member = (over: Partial<TeamMember>): TeamMember => ({
  userId: "u",
  name: "User",
  email: "u@example.com",
  role: "employee",
  employeeId: null,
  department: null,
  managerId: null,
  supervisorId: null,
  schedule: null,
  ...over,
});

describe("permission priority", () => {
  it("administrator manages everyone below", () => {
    expect(canManageRole("admin", "manager")).toBe(true);
    expect(canManageRole("admin", "supervisor")).toBe(true);
    expect(canManageRole("admin", "employee")).toBe(true);
  });
  it("manager manages supervisors and employees only", () => {
    expect(canManageRole("manager", "supervisor")).toBe(true);
    expect(canManageRole("manager", "employee")).toBe(true);
    expect(canManageRole("manager", "admin")).toBe(false);
    expect(canManageRole("manager", "manager")).toBe(false);
  });
  it("supervisor manages employees only", () => {
    expect(canManageRole("supervisor", "employee")).toBe(true);
    expect(canManageRole("supervisor", "supervisor")).toBe(false);
    expect(canManageRole("supervisor", "manager")).toBe(false);
    expect(canManageRole("supervisor", "admin")).toBe(false);
  });
  it("employees cannot change permissions", () => {
    expect(canManageRole("employee", "employee")).toBe(false);
    expect(canManageRole("employee", "admin")).toBe(false);
  });
});

describe("hierarchy tree", () => {
  it("nests employees under supervisors and supervisors under managers", () => {
    const tree = buildHierarchyTree([
      member({ userId: "a", role: "admin", name: "Admin" }),
      member({ userId: "m", role: "manager", name: "Manager" }),
      member({ userId: "s", role: "supervisor", name: "Supervisor", managerId: "m" }),
      member({ userId: "e", role: "employee", name: "Employee", supervisorId: "s", managerId: "m" }),
    ]);
    const admin = tree.find((n) => n.member.userId === "a");
    const manager = tree.find((n) => n.member.userId === "m");
    expect(admin).toBeTruthy();
    expect(manager?.children.map((n) => n.member.userId)).toEqual(["s"]);
    expect(manager?.children[0]?.children.map((n) => n.member.userId)).toEqual(["e"]);
  });
  it("keeps members with missing parents visible at the top", () => {
    const tree = buildHierarchyTree([member({ userId: "e", role: "employee", supervisorId: "gone" })]);
    expect(tree.map((n) => n.member.userId)).toEqual(["e"]);
  });
});

const restriction = (over: Partial<AccessRestriction>): AccessRestriction => ({
  id: "r1",
  targetUserId: "e",
  restrictionType: "suspend",
  value: null,
  reason: "Test",
  startsAt: "2026-01-01T00:00:00Z",
  endsAt: null,
  createdBy: "s",
  createdByName: "Supervisor",
  createdAt: "2026-01-01T00:00:00Z",
  revokedBy: null,
  revokedAt: null,
  ...over,
});

describe("restriction activity", () => {
  const now = new Date("2026-06-01T00:00:00Z");
  it("is active when started, unrevoked and open-ended", () => {
    expect(isRestrictionActive(restriction({}), now)).toBe(true);
  });
  it("is inactive before the start date and after the end date", () => {
    expect(isRestrictionActive(restriction({ startsAt: "2026-07-01T00:00:00Z" }), now)).toBe(false);
    expect(isRestrictionActive(restriction({ endsAt: "2026-05-01T00:00:00Z" }), now)).toBe(false);
  });
  it("is inactive once revoked", () => {
    expect(isRestrictionActive(restriction({ revokedAt: "2026-02-01T00:00:00Z", revokedBy: "s" }), now)).toBe(false);
  });
  it("detects suspension and privilege restrictions", () => {
    expect(isSuspended([restriction({})], now)).toBe(true);
    expect(isSuspended([restriction({ restrictionType: "page", value: "/cases" })], now)).toBe(false);
    expect(restrictedPrivileges([restriction({ restrictionType: "privilege", value: "delete" })], now)).toEqual(["delete"]);
  });
  it("matches restricted pages and their sub-paths", () => {
    const list = [restriction({ restrictionType: "page", value: "/cases" })];
    expect(isPathRestricted("/cases", list, now)).toBe(true);
    expect(isPathRestricted("/cases/abc", list, now)).toBe(true);
    expect(isPathRestricted("/people", list, now)).toBe(false);
  });
});
