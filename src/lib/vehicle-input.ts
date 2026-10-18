import { z } from "zod";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().transform((value) => value || null);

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