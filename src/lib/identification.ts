import { z } from "zod";
import { daysSincePlateExpired } from "@/lib/plate-status";

export const identificationDateSchema = z.union([z.literal(""), z.string().date()])
  .transform((value) => value || null).optional();

export const identificationFieldsSchema = z.object({
  national_id_issued_date: identificationDateSchema,
  national_id_expiry_date: identificationDateSchema,
  driver_license_issued_date: identificationDateSchema,
  driver_license_expiry_date: identificationDateSchema,
});

export type IdentificationType = "nira" | "license";
export const IDENTIFICATION_RENEWAL_WARNING_DAYS = 30;

export function identificationDaysUntilRenewal(expiry: string | null | undefined, today: Date = new Date()): number | null {
  if (!expiry || !z.string().date().safeParse(expiry).success) return null;
  const expiryDay = Date.parse(`${expiry}T00:00:00Z`);
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const days = Math.round((expiryDay - todayDay) / 86_400_000);
  return days >= 0 && days <= IDENTIFICATION_RENEWAL_WARNING_DAYS ? days : null;
}

export const IDENTIFICATION_VALIDITY_YEARS: Record<IdentificationType, number> = {
  nira: 10,
  license: 3,
};

function addCalendarYears(date: string, years: number): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;
  const year = Number(match[1]) + years;
  const month = Number(match[2]);
  const day = Number(match[2]) === 2 && Number(match[3]) === 29
    && !(year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)) ? 28 : Number(match[3]);
  const result = new Date(Date.UTC(year, month - 1, day));
  if (result.getUTCFullYear() !== year || result.getUTCMonth() !== month - 1) return null;
  return result.toISOString().slice(0, 10);
}

export function identificationExpiryFromIssued(issued: string | null | undefined, type: IdentificationType): string | null {
  if (!issued) return null;
  return addCalendarYears(issued, IDENTIFICATION_VALIDITY_YEARS[type]);
}

export function identificationExpiryLabel(expiry: string | null | undefined, today: Date = new Date()): string | null {
  const days = daysSincePlateExpired(expiry, today);
  return days === null ? null : `Expired ${days} day${days === 1 ? "" : "s"} ago`;
}
