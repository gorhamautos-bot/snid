import { z } from "zod";
import { RENEWAL_FEES_CENTS, type RenewalItem } from "./renewal-submission";

export const RENEWAL_ITEM_LABELS: Record<RenewalItem, string> = {
  plate: "Plate number", license: "Driver’s License", nira: "ID number (NIRA)",
};
export const renewalReceiptSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  middleInitial: z.string().max(2),
  lastName: z.string().trim().min(1).max(100),
  dateOfBirth: z.string().date(),
  completedOn: z.string().date(),
  items: z.array(z.object({
    item: z.enum(["plate", "license", "nira"]),
    lastFour: z.string().length(4),
    expiresOn: z.string().date(),
  }).strict()).min(1).max(3).refine((items) => new Set(items.map(({ item }) => item)).size === items.length),
}).strict();
export type RenewalReceiptData = z.infer<typeof renewalReceiptSchema>;

// Called only with authoritative completion evidence, never browser form values.
export function createRenewalReceipt(input: {
  paymentConfirmed: boolean; renewalConfirmed: boolean;
  firstName: string; middleName: string | null; lastName: string;
  dateOfBirth: string; completedOn: string;
  items: { item: RenewalItem; identifier: string; expiresOn: string }[];
}): RenewalReceiptData | null {
  if (!input.paymentConfirmed || !input.renewalConfirmed) return null;
  const parsed = renewalReceiptSchema.safeParse({
    firstName: input.firstName,
    middleInitial: Array.from(input.middleName?.trim() ?? "")[0] ?? "",
    lastName: input.lastName,
    dateOfBirth: input.dateOfBirth,
    completedOn: input.completedOn,
    items: input.items.map(({ item, identifier, expiresOn }) => ({
      item, lastFour: identifier.replace(/[^\p{L}\p{N}]/gu, "").slice(-4), expiresOn,
    })),
  });
  return parsed.success ? parsed.data : null;
}
export function receiptTotalCents(receipt: RenewalReceiptData) {
  return receipt.items.reduce((total, { item }) => total + RENEWAL_FEES_CENTS[item], 0);
}
export function renewalReceiptText(receipt: RenewalReceiptData): string {
  const name = [receipt.firstName, receipt.middleInitial ? `${receipt.middleInitial}.` : "", receipt.lastName].filter(Boolean).join(" ");
  return `SNID Registry: Payment successful — USD ${(receiptTotalCents(receipt) / 100).toFixed(2)}. Renewal completed. ${name}. Date of birth: ${receipt.dateOfBirth}. ${receipt.items.map(({ item, lastFour, expiresOn }) => `${RENEWAL_ITEM_LABELS[item]} ending ${lastFour}: renewed, expires ${expiresOn}`).join("; ")}. Confirmed: ${receipt.completedOn}.`;
}