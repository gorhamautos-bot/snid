import { z } from "zod";

export const RENEWAL_WARNING_DAYS = 30;
export type ExpiryStatus = { state: "unknown" | "expired" | "soon" | "valid"; days: number | null };

/** Calendar-day status for current plates and identification, never archived dates. */
export function expiryStatus(date: string | null | undefined, today = new Date()): ExpiryStatus {
  if (!date || !z.string().date().safeParse(date).success) return { state: "unknown", days: null };
  const now = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const days = Math.round((Date.parse(`${date}T00:00:00Z`) - now) / 86_400_000);
  return { state: days < 0 ? "expired" : days <= RENEWAL_WARNING_DAYS ? "soon" : "valid", days };
}