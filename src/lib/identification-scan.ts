export type ScanIdentificationType = "national_id" | "driver_license_number";

export function normalizeScannedIdentifier(value: string) {
  return value.toUpperCase().replace(/[\s-]/g, "").trim();
}

export function matchesScannedIdentifier(record: { national_id?: string | null; driver_license_number?: string | null }, type: ScanIdentificationType, number: string) {
  const term = normalizeScannedIdentifier(number);
  return Boolean(term && record[type] && normalizeScannedIdentifier(record[type] ?? "") === term);
}

// Prefer explicitly labelled numbers. Unlabelled candidates require staff review.
export function extractIdentificationCandidates(text: string): string[] {
  const labelled = [...text.matchAll(/(?:NIRA|NIN|NATIONAL\s*ID|ID\s*(?:NUMBER|NO\.?|#)?|LICEN[CS]E\s*(?:NUMBER|NO\.?|#)?|DL\s*(?:NO\.?)?)\s*[:#-]?\s*([A-Z0-9][A-Z0-9 -]{3,35})/gi)]
    .map((match) => (match[1] ?? "").trim());
  const tokens = text.match(/\b[A-Z0-9][A-Z0-9-]{3,29}\b/gi) ?? [];
  return [...new Set([...labelled, ...tokens].map((value) => value.trim()).filter((value) => /\d/.test(value) && !/^\d{4}[-/]\d{2}[-/]\d{2}$/.test(value)))].slice(0, 8);
}