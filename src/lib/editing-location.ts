export function canEditOfficialDetails(pathname: string, isNewEntry = false) {
  return isNewEntry || pathname === "/court-dashboard";
}

export function canBrowsePeopleWithoutLookup(pathname: string) {
  return pathname === "/court-dashboard";
}

export function canDeleteProfiles(pathname: string, canDeleteRecords: boolean) {
  return pathname === "/people" && canDeleteRecords;
}

export const personRefreshKeys = ["person", "people", "people-options", "global-search", "record-changes", "court-dashboard", "cases", "case", "family-events", "document", "public-directory"] as const;