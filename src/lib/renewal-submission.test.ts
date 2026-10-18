import { describe, expect, it } from "vitest";
import { assessRenewalEligibility, canContinueRenewal, identityVerificationSchema, nextRenewalStep, plateRenewalSchema, renewalConfirmationSchema, renewalTotalCents, verifiedRenewalConfirmationSchema } from "./renewal-submission";

describe("60-day renewal eligibility for every profile", () => {
  const today = new Date("2026-10-18T23:59:00Z");
  it("includes plate, NIRA and license expiring in exactly 60 days", () => {
    expect(assessRenewalEligibility([{ item: "plate", expiresOn: "2026-12-17" }, { item: "license", expiresOn: "2026-12-17" }, { item: "nira", expiresOn: "2026-12-17" }], today).eligibleItems).toEqual(["plate", "license", "nira"]);
  });
  it("excludes items expiring in 61 days and marks them up to date", () => {
    expect(assessRenewalEligibility([{ item: "nira", expiresOn: "2026-12-18" }], today)).toMatchObject({ eligibleItems: [], allUpToDate: true });
  });
  it("includes expiration today", () => expect(assessRenewalEligibility([{ item: "license", expiresOn: "2026-10-18" }], today).eligibleItems).toEqual(["license"]));
  it("does not mark already expired information up to date or eligible", () => expect(assessRenewalEligibility([{ item: "plate", expiresOn: "2026-10-17" }], today)).toMatchObject({ eligibleItems: [], allUpToDate: false, hasExpired: true }));
  it("does not mark unknown dates up to date", () => {
    for (const expiresOn of [null, "invalid", "2026-02-30"]) expect(assessRenewalEligibility([{ item: "nira", expiresOn }], today)).toMatchObject({ eligibleItems: [], allUpToDate: false, hasUnknown: true });
    expect(assessRenewalEligibility([], today).allUpToDate).toBe(false);
  });
  it("allows only the due item when the person has mixed expiry dates", () => {
    const result = assessRenewalEligibility([{ item: "license", expiresOn: "2026-11-01" }, { item: "nira", expiresOn: "2030-10-18" }], today);
    expect(canContinueRenewal(true, ["nira"], result.eligibleItems)).toBe(false);
    expect(canContinueRenewal(true, ["license"], result.eligibleItems)).toBe(true);
  });
});

describe("renewal step order", () => {
  it("requires selection review before payment code entry", () => {
    const review = nextRenewalStep("selection", true, ["plate", "license"], ["plate", "license"]);
    expect(review).toBe("review");
    expect(nextRenewalStep(review, true, ["plate", "license"], ["plate", "license"])).toBe("confirmation");
  });
  it("keeps review locked without verified eligible selections", () => {
    expect(nextRenewalStep("review", false, ["plate"], ["plate"])).toBe("review");
    expect(nextRenewalStep("review", true, [], ["plate"])).toBe("review");
    expect(nextRenewalStep("review", true, ["license"], ["plate"])).toBe("review");
  });
  it("requires another review after returning to change the selection", () => {
    expect(nextRenewalStep("selection", true, ["nira"], ["nira", "license"])).toBe("review");
    expect(nextRenewalStep("identity", true, ["nira"], ["nira"])).toBe("identity");
  });
  it("requires verification evidence and selected items with the code", () => {
    expect(verifiedRenewalConfirmationSchema.safeParse({ confirmationCode: "CODE-123" }).success).toBe(false);
    expect(verifiedRenewalConfirmationSchema.safeParse({ confirmationCode: "CODE-123", verificationToken: "token", items: [] }).success).toBe(false);
    expect(verifiedRenewalConfirmationSchema.safeParse({ confirmationCode: "CODE-123", verificationToken: "token", items: ["license"] }).success).toBe(true);
  });
  it("requires person verification before selections can continue", () => expect(canContinueRenewal(false, ["plate"], ["plate"])).toBe(false));
  it("requires a renewal selection before Next", () => expect(canContinueRenewal(true, [], ["plate"])).toBe(false));
  it("allows multiple eligible renewals after verification", () => expect(canContinueRenewal(true, ["plate", "license", "nira"], ["plate", "license", "nira"])).toBe(true));
  it("rejects a renewal not eligible for the verified person", () => expect(canContinueRenewal(true, ["nira"], ["license"])).toBe(false));
});

describe("confirmation-code-only payment entry", () => {
  it("requires a nonblank confirmation code", () => {
    expect(renewalConfirmationSchema.safeParse({ confirmationCode: "   " }).success).toBe(false);
    expect(renewalConfirmationSchema.parse({ confirmationCode: " RECEIPT-123 " })).toEqual({ confirmationCode: "RECEIPT-123" });
  });
  it("rejects debit card numbers", () => {
    expect(renewalConfirmationSchema.safeParse({ confirmationCode: "RECEIPT-123", debitCardNumber: "1234" }).success).toBe(false);
  });
  it("rejects account numbers", () => {
    expect(renewalConfirmationSchema.safeParse({ confirmationCode: "RECEIPT-123", accountNumber: "1234" }).success).toBe(false);
  });
});

const identity = { documentType: "license", idNumber: "DL-123456", dateOfBirth: "1990-01-01", phone: "+252 612345678" };
describe("separate official submission rules", () => {
  it("requires ID type, number, birth date and phone for identity verification", () => {
    expect(identityVerificationSchema.safeParse(identity).success).toBe(true);
    for (const field of Object.keys(identity)) {
      expect(identityVerificationSchema.safeParse({ ...identity, [field]: "" }).success).toBe(false);
    }
  });
  it("allows State ID", () => {
    expect(identityVerificationSchema.safeParse({ ...identity, documentType: "state_id" }).success).toBe(true);
  });
  it("requires existing plate in addition to identity fields for renewal", () => {
    expect(plateRenewalSchema.safeParse(identity).success).toBe(false);
    expect(plateRenewalSchema.safeParse({ ...identity, plateNumber: "ABC-123" }).success).toBe(true);
    for (const field of Object.keys(identity)) {
      expect(plateRenewalSchema.safeParse({ ...identity, plateNumber: "ABC-123", [field]: "" }).success).toBe(false);
    }
  });
  it("rejects renewal fields in identity verification", () => {
    expect(identityVerificationSchema.safeParse({ ...identity, plateNumber: "ABC-123" }).success).toBe(false);
  });
  it("rejects invalid or future birth dates", () => {
    for (const dateOfBirth of ["2026-02-30", "2999-01-01"]) {
      expect(identityVerificationSchema.safeParse({ ...identity, dateOfBirth }).success).toBe(false);
    }
  });
});
describe("USD renewal fees", () => {
  it("charges 30 dollars for plate renewal", () => expect(renewalTotalCents(["plate"])).toBe(3000));
  it("charges 25 dollars for license renewal", () => expect(renewalTotalCents(["license"])).toBe(2500));
  it("charges 9 dollars for NIRA renewal", () => expect(renewalTotalCents(["nira"])).toBe(900));
  it("combines two selections into one total", () => expect(renewalTotalCents(["plate", "license"])).toBe(5500));
  it("combines all three into 64 dollars", () => expect(renewalTotalCents(["plate", "license", "nira"])).toBe(6400));
  it("never charges twice for the same selected item", () => expect(renewalTotalCents(["plate", "plate"])).toBe(3000));
});