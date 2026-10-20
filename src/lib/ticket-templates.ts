import { z } from "zod";

export const ticketTemplateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  violation: z.string().trim().min(1).max(200),
  fine_amount: z.coerce.number().finite().min(0).max(99999999.99).refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 0.000001, "Use at most two decimal places"),
  location: z.string().trim().max(200).default(""),
  notes: z.string().trim().max(2000).default(""),
});
export type TicketTemplateValues = z.infer<typeof ticketTemplateSchema>;
export function ticketTemplateDefaults(template: TicketTemplateValues) {
  return { violation: template.violation, fine_amount: String(template.fine_amount), location: template.location, notes: template.notes };
}