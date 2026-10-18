import { z } from "zod";

export function plateExpiryFromRenewal(renewal: string | null | undefined): string | null {
  if (!renewal || !z.string().date().safeParse(renewal).success) return null;
  const year = Number(renewal.slice(0, 4)) + 1;
  const month = Number(renewal.slice(5, 7));
  const day = Number(renewal.slice(8, 10));
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(Math.min(day, lastDay)).padStart(2, "0")}`;
}

// Omitted (undefined) values must stay undefined so partial updates can drop
// them via omitUndefined; only present-but-empty values become null.
const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((value) => (value === undefined ? undefined : value || null));

export const plateDateSchema = z.union([z.literal(""), z.string().date()])
  .transform((value) => value || null).optional();

export const vehicleFieldsSchema = z.object({
  make: optionalText(120),
  model: optionalText(120),
  year: optionalText(10),
  color: optionalText(60),
  plate_number: optionalText(40),
  plate_renew_date: plateDateSchema,
  plate_expiry_date: plateDateSchema,
  jurisdiction: optionalText(200),
  case_number: optionalText(40),
});

// The field schemas above transform omitted (undefined) values to null, so an
// update payload built from parsed data must drop keys the caller never sent,
// otherwise a partial update would erase saved columns (e.g. court/case number).
export function omitUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined)) as Partial<T>;
}