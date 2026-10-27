import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { AccessRestriction, TeamMember, TeamRole } from "@/lib/team-hierarchy";

function toTeamRole(role: string): TeamRole {
  return role === "admin" ? "admin" : role === "manager" ? "manager" : role === "supervisor" ? "supervisor" : "employee";
}

export const getTeamOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [{ data: profiles, error: pe }, { data: roles, error: re }, { data: assignments, error: ae }, { data: restrictions, error: se }] =
      await Promise.all([
        context.supabase.from("profiles").select("id, full_name, email, badge_number"),
        context.supabase.from("user_roles").select("user_id, role"),
        context.supabase.from("org_assignments").select("*"),
        context.supabase.from("access_restrictions").select("*").order("created_at", { ascending: false }).limit(500),
      ]);
    if (pe) throw new Error(pe.message);
    if (re) throw new Error(re.message);
    if (ae) throw new Error(ae.message);
    if (se) throw new Error(se.message);

    const roleByUser = new Map<string, TeamRole>();
    for (const r of roles ?? []) {
      const next = toTeamRole(r.role);
      const prev = roleByUser.get(r.user_id);
      const rank = { admin: 4, manager: 3, supervisor: 2, employee: 1 } as const;
      if (!prev || rank[next] > rank[prev]) roleByUser.set(r.user_id, next);
    }
    const assignmentByUser = new Map((assignments ?? []).map((a) => [a.user_id, a]));

    const members: TeamMember[] = (profiles ?? [])
      .filter((p) => roleByUser.has(p.id))
      .map((p) => {
        const a = assignmentByUser.get(p.id);
        return {
          userId: p.id,
          name: p.full_name || p.email || "Unknown",
          email: p.email ?? "",
          role: roleByUser.get(p.id) ?? "employee",
          employeeId: a?.employee_id ?? null,
          department: a?.department ?? null,
          managerId: a?.manager_id ?? null,
          supervisorId: a?.supervisor_id ?? null,
          schedule: a?.schedule ? JSON.stringify(a.schedule) : null,
        };
      });

    const history: AccessRestriction[] = (restrictions ?? []).map((r) => ({
      id: r.id,
      targetUserId: r.target_user_id,
      restrictionType: r.restriction_type as AccessRestriction["restrictionType"],
      value: r.value,
      reason: r.reason,
      startsAt: r.starts_at,
      endsAt: r.ends_at,
      createdBy: r.created_by,
      createdByName: r.created_by_name,
      createdAt: r.created_at,
      revokedBy: r.revoked_by,
      revokedAt: r.revoked_at,
    }));

    const myRole = roleByUser.get(context.userId) ?? "employee";
    const manageable: string[] = [];
    for (const m of members) {
      if (m.userId === context.userId) continue;
      const { data: can } = await context.supabase.rpc("can_manage_user", { _actor: context.userId, _target: m.userId });
      if (can === true) manageable.push(m.userId);
    }

    return { myRole, myUserId: context.userId, members, restrictions: history, manageable };
  });

const assignmentInput = z.object({
  userId: z.string().uuid(),
  employeeId: z.string().trim().min(1, "Employee ID is required"),
  department: z.string().trim().min(1, "Department is required"),
  managerId: z.string().uuid().nullable(),
  supervisorId: z.string().uuid().nullable(),
  schedule: z.string().trim().nullable(),
});

export const saveTeamAssignment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => assignmentInput.parse(data))
  .handler(async ({ data, context }) => {
    // The database function accepts nulls for the optional fields; the
    // generated RPC types mark every argument as required, so cast here.
    const args = {
      _target: data.userId,
      _employee_id: data.employeeId,
      _department: data.department,
      _manager: data.managerId,
      _supervisor: data.supervisorId,
      _schedule: data.schedule ? { note: data.schedule } : null,
    } as unknown as {
      _target: string; _employee_id: string; _department: string; _manager: string; _supervisor: string; _schedule: { note: string };
    };
    const { error } = await context.supabase.rpc("assign_team_member", args);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const restrictionInput = z.object({
  targetUserId: z.string().uuid(),
  restrictionType: z.enum(["suspend", "page", "privilege", "schedule"]),
  value: z.string().trim().nullable(),
  reason: z.string().trim().min(1, "A reason is required"),
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
});

export const restrictAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => restrictionInput.parse(data))
  .handler(async ({ data, context }) => {
    // The database function accepts nulls for the optional fields; the
    // generated RPC types mark every argument as required, so cast here.
    const args = {
      _target: data.targetUserId,
      _type: data.restrictionType,
      _value: data.value,
      _reason: data.reason,
      _starts_at: data.startsAt,
      _ends_at: data.endsAt,
    } as unknown as { _target: string; _type: string; _value: string; _reason: string; _starts_at: string; _ends_at: string };
    const { error } = await context.supabase.rpc("apply_access_restriction", args);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const restoreAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ restrictionId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("revoke_access_restriction", { _id: data.restrictionId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const createMemberInput = z.object({
  fullName: z.string().trim().min(1, "Full name is required"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  badgeNumber: z.string().trim().nullable(),
  role: z.enum(["admin", "manager", "supervisor", "employee"]),
});

export const createTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => createMemberInput.parse(data))
  .handler(async ({ data, context }) => {
    // Privileged operation: only administrators may create staff accounts.
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Only administrators can add team members");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName },
    });
    if (createError) throw new Error(createError.message);
    const userId = created.user?.id;
    if (!userId) throw new Error("Account creation failed");

    // The handle_new_user trigger creates the profile row; set name/badge and role.
    const { error: profileError } = await supabaseAdmin
      .from("profiles")
      .update({ full_name: data.fullName, badge_number: data.badgeNumber })
      .eq("id", userId);
    if (profileError) throw new Error(profileError.message);
    const { error: roleError } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: userId, role: data.role === "employee" ? "user" : data.role });
    if (roleError) throw new Error(roleError.message);
    return { userId };
  });
