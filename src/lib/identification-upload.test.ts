import { describe, expect, it } from "vitest";
import { validateIdentificationUploads } from "./identification-upload";

describe("single identification uploads", () => {
  for (const type of ["National ID card", "Driver's license"]) {
    const image = { document_type: type, mime_type: "image/jpeg" };
    it(`allows exactly one ${type} image`, () => {
      expect(() => validateIdentificationUploads([], [image])).not.toThrow();
      expect(() => validateIdentificationUploads([], [image, image])).toThrow();
    });
    it(`allows one replacement ${type} image for existing profiles`, () => {
      expect(() => validateIdentificationUploads([{ document_type: type }], [image])).not.toThrow();
      expect(() => validateIdentificationUploads([{ document_type: type }, { document_type: type }], [image])).not.toThrow();
    });
    it(`rejects non-image ${type} files`, () => {
      expect(() => validateIdentificationUploads([], [{ ...image, mime_type: "application/pdf" }])).toThrow();
    });
  }
  it("allows one image of each type independently", () => {
    expect(() => validateIdentificationUploads([], [
      { document_type: "National ID card", mime_type: "image/png" },
      { document_type: "Driver's license", mime_type: "image/jpeg" },
    ])).not.toThrow();
  });
  it("retains legacy duplicates and leaves other document types unrestricted", () => {
    expect(() => validateIdentificationUploads([{ document_type: "Driver's license" }, { document_type: "Driver's license" }], [
      { document_type: "Court document", mime_type: "application/pdf" },
      { document_type: "Court document", mime_type: "application/pdf" },
    ])).not.toThrow();
  });
});