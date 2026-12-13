function calendarDate(value: string | null | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

/** Completed calendar years; saved death dates stop the age from increasing. */
export function personAge(
  birthDate: string | null | undefined,
  deathDate?: string | null,
  now = new Date(),
): number | null {
  const birth = calendarDate(birthDate);
  const end = deathDate ? calendarDate(deathDate) : now;
  if (!birth || !end || !Number.isFinite(end.getTime()) || birth > end) return null;
  let age = end.getUTCFullYear() - birth.getUTCFullYear();
  if (end.getUTCMonth() < birth.getUTCMonth() ||
    (end.getUTCMonth() === birth.getUTCMonth() && end.getUTCDate() < birth.getUTCDate())) age--;
  return age;
}