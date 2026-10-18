import { isSingleIdentificationType } from "./identification-upload";

type IdentificationFile = {
  document_type: string | null;
  person_id?: string | null;
  replaced_at?: string | null;
  file_name: string | null;
  document_date?: string | null;
  expiry_date?: string | null;
  case_status?: string | null;
};

export type IdentificationSearchProfile = {
  id?: string | undefined;
  national_id?: string | null | undefined;
  driver_license_number?: string | null | undefined;
};

const normalize = (value: string) => value.toLowerCase().replace(/['’()]/g, "").replace(/\s+/g, " ").trim();
const aliases = {
  "National ID card": ["id number nira", "id number", "nira", "national id card", "id card"],
  "Driver's license": ["driver license", "drivers license", "driver license number", "drivers license number", "driving license"],
};

/** Applies the same profile/type boundary to history and general document lists. */
export function searchIdentificationDocuments<T extends IdentificationFile>(
  files: T[], query: string, profile: IdentificationSearchProfile,
  options: { historyOnly?: boolean; documentType?: string | undefined } = {},
): T[] {
  const term = normalize(query);
  const requestedType = Object.entries(aliases).find(([, names]) => names.includes(term))?.[0];
  const numberTypes = term ? [
    ...(profile.national_id && normalize(profile.national_id).includes(term) ? ["National ID card"] : []),
    ...(profile.driver_license_number && normalize(profile.driver_license_number).includes(term) ? ["Driver's license"] : []),
  ] : [];
  return files.filter((file) => {
    if (file.person_id && file.person_id !== profile.id) return false;
    if (options.documentType && file.document_type !== options.documentType) return false;
    if (options.historyOnly && !file.replaced_at) return false;
    if (!term) return !options.historyOnly && !file.replaced_at;
    if (requestedType) return file.document_type === requestedType;
    if (numberTypes.length) return numberTypes.includes(file.document_type ?? "");
    return [file.file_name, file.document_date, file.expiry_date, file.replaced_at, file.case_status,
      ...(isSingleIdentificationType(file.document_type) ? [] : [file.document_type]),
    ].some((value) => value && normalize(value).includes(term));
  });
}