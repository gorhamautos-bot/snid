import { z } from "zod";
import { expiryStatus } from "./expiry-status";
import type { RenewalReceiptData } from "./renewal-receipt";

const identityFields = {
  documentType: z.enum(["license", "state_id"]),
  idNumber: z.string().trim().min(1, "Enter your identification number").max(80).regex(/^[A-Za-z0-9 -]+$/, "Use letters, numbers, spaces or hyphens"),
  dateOfBirth: z.string().date("Enter a valid date of birth").refine((value) => value <= new Date().toISOString().slice(0, 10), "Date of birth cannot be in the future"),
  phone: z.string().trim().min(7, "Enter your phone number").max(25).regex(/^\+?[0-9 ()-]+$/, "Enter a valid phone number"),
};

export const identityVerificationSchema = z.object(identityFields).strict();
export const renewalConfirmationSchema = z.object({
  confirmationCode: z.string().trim().min(1, "Enter your payment confirmation code").max(128, "Confirmation code is too long"),
}).strict();
export const plateRenewalSchema = z.object({
  ...identityFields,
  plateNumber: z.string().trim().min(1, "Enter your existing plate number").max(30).regex(/^[A-Za-z0-9 -]+$/, "Use letters, numbers, spaces or hyphens"),
}).strict();

export type IdentityVerificationInput = z.infer<typeof identityVerificationSchema>;
export type PlateRenewalInput = z.infer<typeof plateRenewalSchema>;
export const RENEWAL_FEES_CENTS = { plate: 3000, license: 2500, nira: 900 } as const;
export type RenewalItem = keyof typeof RENEWAL_FEES_CENTS;
export const renewalSelectionSchema = z.array(z.enum(["plate", "license", "nira"])).min(1, "Select at least one renewal");
export const verifiedRenewalConfirmationSchema = renewalConfirmationSchema.extend({
  verificationToken: z.string().trim().min(1).max(2048),
  items: renewalSelectionSchema,
}).strict();
export const RENEWAL_ELIGIBILITY_DAYS = 60;
export const RENEWALS_UP_TO_DATE_MESSAGE = "Everything is good. All your information is up-to-date, and there is nothing else to do. Please check back again later.";
export type RenewalExpiry = { item: RenewalItem; expiresOn: string | null };
export function assessRenewalEligibility(expiries: RenewalExpiry[], today = new Date()) {
  const statuses = expiries.map((entry) => ({ ...entry, ...expiryStatus(entry.expiresOn, today) }));
  const eligibleItems = [...new Set(statuses.filter((entry) => entry.days !== null && entry.days >= 0 && entry.days <= RENEWAL_ELIGIBILITY_DAYS).map((entry) => entry.item))];
  return {
    eligibleItems,
    allUpToDate: statuses.length > 0 && statuses.every((entry) => entry.days !== null && entry.days > RENEWAL_ELIGIBILITY_DAYS),
    hasExpired: statuses.some((entry) => entry.state === "expired"),
    hasUnknown: statuses.length === 0 || statuses.some((entry) => entry.state === "unknown"),
  };
}
export type RenewalVerificationResult = SubmissionUnavailable | { status: "verified"; verificationToken: string; eligibleItems: RenewalItem[]; expiries: RenewalExpiry[] };
export function canContinueRenewal(verified: boolean, items: RenewalItem[], eligibleItems: RenewalItem[]): boolean {
  return verified && renewalSelectionSchema.safeParse(items).success && items.every((item) => eligibleItems.includes(item));
}
export type RenewalStep = "identity" | "selection" | "review" | "confirmation";
export function nextRenewalStep(step: RenewalStep, verified: boolean, items: RenewalItem[], eligibleItems: RenewalItem[]): RenewalStep {
  if (!canContinueRenewal(verified, items, eligibleItems)) return step;
  if (step === "selection") return "review";
  if (step === "review") return "confirmation";
  return step;
}
export function renewalTotalCents(items: RenewalItem[]): number {
  return [...new Set(items)].reduce((total, item) => total + RENEWAL_FEES_CENTS[item], 0);
}

export type SubmissionUnavailable = { status: "unavailable"; message: string };
export type RenewalCompletionResult = SubmissionUnavailable | { status: "completed"; receipt: RenewalReceiptData };