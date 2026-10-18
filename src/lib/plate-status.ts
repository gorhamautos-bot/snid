// Browser-safe pure helper: decides whether a vehicle plate is expired.
export function isPlateExpired(expiryDate: string | null | undefined, today: Date = new Date()): boolean {
  if (!expiryDate) return false;
  const parsed = new Date(`${expiryDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  const startOfToday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return parsed.getTime() < startOfToday;
}
