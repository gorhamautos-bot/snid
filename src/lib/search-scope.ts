import { z } from "zod";

export const searchScopeSchema = z.enum(["all", "vehicles", "reports", "tickets", "warnings"]);
export type SearchScope = z.infer<typeof searchScopeSchema>;
export const parseSearchScope = (value: unknown): SearchScope => {
  const parsed = searchScopeSchema.safeParse(value);
  return parsed.success ? parsed.data : "all";
};

export type OwnerPerson = { id: string; full_name: string; city: string | null; national_id: string | null; wanted_level: number | null; photo_path: string | null };
export type OwnerVehicle = { person_id: string };

/**
 * Add the owners of matched vehicles to the people results so a plate (or any
 * vehicle match) also finds the person, without duplicating people already
 * matched by name or identifier.
 */
export function mergeVehicleOwners<T extends OwnerPerson>(people: T[], vehicles: OwnerVehicle[], owners: T[]): T[] {
  if (!vehicles.length) return people;
  const matched = new Set(vehicles.map((vehicle) => vehicle.person_id));
  const known = new Set(people.map((person) => person.id));
  return [...people, ...owners.filter((owner) => matched.has(owner.id) && !known.has(owner.id))];
}

export function scopeSearchResults<T extends { people: unknown[]; cases: unknown[]; vehicles: unknown[]; documents: unknown[]; reports: unknown[]; tickets: unknown[]; warnings: unknown[] }>(results: T, scope: SearchScope): T {
  if (scope === "all") return results;
  return { ...results, people: [], cases: [], documents: [], vehicles: scope === "vehicles" ? results.vehicles : [], reports: scope === "reports" ? results.reports : [], tickets: scope === "tickets" ? results.tickets : [], warnings: scope === "warnings" ? results.warnings : [] };
}