import { z } from "zod";

export const PERSON_STATUSES = ["active", "deceased", "unknown"] as const;
export const personStatusSchema = z.enum(PERSON_STATUSES);
export type PersonStatus = z.infer<typeof personStatusSchema>;
export type PersonStatusFilter = PersonStatus | "all";

export function personStatus(value: unknown): PersonStatus {
  const parsed = personStatusSchema.safeParse(value);
  return parsed.success ? parsed.data : "unknown";
}

export function personStatusLabel(value: unknown) {
  const status = personStatus(value);
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function filterByPersonStatus<T extends { person_status?: string | null }>(rows: T[], status: PersonStatusFilter): T[] {
  return status === "all" ? rows : rows.filter((row) => personStatus(row.person_status) === status);
}