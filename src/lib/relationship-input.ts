import { z } from "zod";

const date = z.string().max(10).optional().transform((v) => v || null);
export const relationshipInputSchema = z.object({
  person_id: z.string().uuid(),
  related_person_id: z.string().uuid(),
  relationship: z.enum(["father", "mother", "daughter", "son", "wife", "husband", "spouse", "parent", "child"]),
  marriage_date: date,
  divorce_date: date,
}).refine((v) => v.person_id !== v.related_person_id, "A person cannot be related to themselves");