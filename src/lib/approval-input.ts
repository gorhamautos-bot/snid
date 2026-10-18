import { z } from "zod";

export const approvalReasonSchema = z.string().trim().min(1, "Explain why this change is needed").max(2000);
export const reviewInputSchema = z.object({ requestId: z.string().uuid(), approve: z.boolean(), note: z.string().trim().max(2000).default("") });