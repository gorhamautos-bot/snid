import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { identityVerificationSchema, plateRenewalSchema, verifiedRenewalConfirmationSchema, type SubmissionUnavailable, type RenewalVerificationResult, type RenewalCompletionResult } from "./renewal-submission";

export const verifyRenewalConfirmation = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => verifiedRenewalConfirmationSchema.parse(input))
  .handler(async (): Promise<RenewalCompletionResult> => {
    setResponseHeader("Cache-Control", "no-store");
    return { status: "unavailable", message: "Payment confirmation verification is not connected. Your code has not been accepted or used. The next step remains locked and no renewal dates have changed." };
  });

// Intentionally fail closed until an authorized service and its response contract
// are configured. Do not look up private registry rows or treat payment as approval.
export const submitIdentityVerification = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => identityVerificationSchema.parse(input))
  .handler(async (): Promise<SubmissionUnavailable> => {
    setResponseHeader("Cache-Control", "no-store");
    return { status: "unavailable", message: "Identity verification is unavailable. No information was sent to a verification service and your identity has not been verified." };
  });

export const verifyRenewalPerson = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => identityVerificationSchema.parse(input))
  .handler(async (): Promise<RenewalVerificationResult> => {
    setResponseHeader("Cache-Control", "no-store");
    return { status: "unavailable", message: "Identity verification is not connected. Your identity has not been verified; renewal selection remains locked." };
  });

export const submitPlateRenewal = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => plateRenewalSchema.parse(input))
  .handler(async (): Promise<SubmissionUnavailable> => {
    setResponseHeader("Cache-Control", "no-store");
    return { status: "unavailable", message: "Plate renewal is unavailable. No renewal request was sent, no payment was taken and your plate has not been renewed." };
  });