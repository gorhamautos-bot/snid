import { z } from "zod";
import { daysSincePlateExpired } from "@/lib/plate-status";

export const identificationDateSchema = z.union([z.literal(""), z.string().date()])
  .transform((value) => value || null).optional();

export const identificationFieldsSchema = z.object({
  national_id_issued_date: identificationDateSchema,
  national_id_expiry_date: identificationDateSchema,
  driver_license_number: z.string().trim().max(80).transform((value) => value || null).optional(),
  driver_license_issued_date: identificationDateSchema,
  driver_license_expiry_date: identificationDateSchema,
});

export function identificationExpiryLabel(expiry: string | null | undefined, today: Date = new Date()): string | null {
  const days = daysSincePlateExpired(expiry, today);
  return days === null ? null : `Expired ${days} day${days === 1 ? "" : "s"} ago`;
}