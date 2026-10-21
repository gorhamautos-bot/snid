import { z } from "zod";

export const searchScopeSchema = z.enum(["all", "vehicles", "reports", "tickets"]);
export type SearchScope = z.infer<typeof searchScopeSchema>;
export const parseSearchScope = (value: unknown): SearchScope => {
  const parsed = searchScopeSchema.safeParse(value);
  return parsed.success ? parsed.data : "all";
};

export function scopeSearchResults<T extends { people: unknown[]; cases: unknown[]; vehicles: unknown[]; documents: unknown[]; reports: unknown[]; tickets: unknown[] }>(results: T, scope: SearchScope): T {
  if (scope === "all") return results;
  return { ...results, people: [], cases: [], documents: [], vehicles: scope === "vehicles" ? results.vehicles : [], reports: scope === "reports" ? results.reports : [], tickets: scope === "tickets" ? results.tickets : [] };
}