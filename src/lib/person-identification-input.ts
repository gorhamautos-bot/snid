import { z } from "zod";
import { identificationDateSchema, identificationExpiryFromIssued } from "@/lib/identification";

export const personIdentificationInputSchema = z.object({
  id: z.string().uuid(),
  type: z.enum(["nira", "license"]),
  number: z.string().trim().min(1, "Identification number is required").max(80),
  issued: identificationDateSchema,
});

export function personIdentificationUpdate(input: z.infer<typeof personIdentificationInputSchema>) {
  const issued = input.issued ?? null;
  const expiry = identificationExpiryFromIssued(issued, input.type);
  return input.type === "nira"
    ? { national_id: input.number, national_id_issued_date: issued, national_id_expiry_date: expiry }
    : { driver_license_number: input.number, driver_license_issued_date: issued, driver_license_expiry_date: expiry };
}