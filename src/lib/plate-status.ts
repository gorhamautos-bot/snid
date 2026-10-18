// Browser-safe pure helper: decides whether a vehicle plate is expired.
export function isPlateExpired(expiryDate: string | null | undefined, today: Date = new Date()): boolean {
  if (!expiryDate) return false;
  const parsed = new Date(`${expiryDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  const startOfToday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return parsed.getTime() < startOfToday;
}

// Browser-safe pure helper: whole days elapsed since the expiry date, or null when not expired.
export function daysSincePlateExpired(
  expiryDate: string | null | undefined,
  today: Date = new Date(),
): number | null {
  if (!expiryDate) return null;
  const parsed = new Date(`${expiryDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  const startOfToday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  if (parsed.getTime() >= startOfToday) return null;
  return Math.round((startOfToday - parsed.getTime()) / 86_400_000);
}
