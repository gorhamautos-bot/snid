import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Maps a case status to its color tone: OPEN = red, PENDING = yellow, CLOSED = blue. */
export function caseStatusTone(status: string | null | undefined): "open" | "pending" | "closed" | null {
  const s = (status ?? "").trim().toUpperCase();
  if (s === "OPEN") return "open";
  if (s === "PENDING") return "pending";
  if (s === "CLOSED") return "closed";
  return null;
}

const FALLBACK_BADGE = "rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground";

/** Badge classes for a case status; falls back to the neutral badge style. */
export function caseStatusBadgeClass(status: string | null | undefined): string {
  const tone = caseStatusTone(status);
  return tone ? `badge-status-${tone}` : FALLBACK_BADGE;
}

/** Select classes so the dropdown itself takes the status color while selected. */
export function caseStatusSelectClass(status: string | null | undefined): string {
  const tone = caseStatusTone(status);
  return tone ? `select-status-${tone}` : "";
}
