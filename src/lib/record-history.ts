import type { Json } from "@/integrations/supabase/types";

export function canDeleteForRoles(roles: readonly string[]): boolean {
  return roles.some((role) => role === "admin" || role === "manager");
}

export function changedFields(before: Json | null, after: Json | null) {
  const oldValues = before && typeof before === "object" && !Array.isArray(before) ? before : {};
  const newValues = after && typeof after === "object" && !Array.isArray(after) ? after : {};
  return [...new Set([...Object.keys(oldValues), ...Object.keys(newValues)])]
    .filter((key) => !["id", "person_id", "criminal_record_id", "created_at", "updated_at", "created_by"].includes(key))
    .filter((key) => JSON.stringify(oldValues[key] ?? null) !== JSON.stringify(newValues[key] ?? null))
    .map((key) => ({ field: key, before: oldValues[key] ?? null, after: newValues[key] ?? null }));
}