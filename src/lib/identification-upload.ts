export const SINGLE_IDENTIFICATION_TYPES = ["National ID card", "Driver's license"] as const;

export function isSingleIdentificationType(type: string | null | undefined): boolean {
  return SINGLE_IDENTIFICATION_TYPES.some((value) => value === type);
}

export function validateIdentificationUploads(
  saved: { document_type: string | null }[],
  pending: { document_type: string | null; mime_type: string }[],
): void {
  for (const type of SINGLE_IDENTIFICATION_TYPES) {
    const uploads = pending.filter((file) => file.document_type === type);
    if (!uploads.length) continue;
    if (uploads.length + saved.filter((file) => file.document_type === type).length > 1) {
      throw new Error(`Only one image is allowed for ${type}.`);
    }
    if (uploads.some((file) => !file.mime_type.startsWith("image/"))) {
      throw new Error(`Choose an image for ${type}.`);
    }
  }
}