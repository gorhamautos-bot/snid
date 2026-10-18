import { describe, expect, it } from "vitest";
import { createRenewalReceipt, renewalReceiptSchema, renewalReceiptText, receiptTotalCents } from "./renewal-receipt";
const evidence = {
  paymentConfirmed: true, renewalConfirmed: true,
  firstName: "Amina", middleName: "Hassan", lastName: "Ali",
  dateOfBirth: "1990-01-02", completedOn: "2026-10-18",
  items: [{ item: "license" as const, identifier: "DL-12345678", expiresOn: "2029-10-18" }],
};
describe("private renewal confirmations", () => {
  it("requires both successful payment and official renewal", () => {
    expect(createRenewalReceipt({ ...evidence, paymentConfirmed: false })).toBeNull();
    expect(createRenewalReceipt({ ...evidence, renewalConfirmed: false })).toBeNull();
    expect(createRenewalReceipt(evidence)).not.toBeNull();
  });
  it("includes first name, middle initial, last name and birth date only", () => {
    const receipt = createRenewalReceipt(evidence);
    expect(receipt).toEqual({ firstName: "Amina", middleInitial: "H", lastName: "Ali", dateOfBirth: "1990-01-02", completedOn: "2026-10-18", items: [{ item: "license", lastFour: "5678", expiresOn: "2029-10-18" }] });
  });
  it("never carries full identifiers or the middle name into message data", () => {
    const receipt = createRenewalReceipt(evidence);
    if (!receipt) throw new Error("Missing receipt");
    expect(renewalReceiptText(receipt)).not.toContain("12345678");
    expect(renewalReceiptText(receipt)).not.toContain("Hassan");
    expect(receiptTotalCents(receipt)).toBe(2500);
    expect(renewalReceiptSchema.safeParse({ ...receipt, phone: "+123456789" }).success).toBe(false);
    expect(renewalReceiptSchema.safeParse({ ...receipt, confirmationCode: "SECRET" }).success).toBe(false);
  });
  it("supports absent middle names and rejects unmaskable identifiers", () => {
    expect(createRenewalReceipt({ ...evidence, middleName: null })?.middleInitial).toBe("");
    expect(createRenewalReceipt({ ...evidence, items: [{ ...evidence.items[0], item: "license", identifier: "12", expiresOn: "2029-10-18" }] })).toBeNull();
  });
});