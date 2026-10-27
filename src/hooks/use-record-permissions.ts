import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getRecordPermissions } from "@/lib/record-access.functions";

export function useRecordPermissions() {
  const fetchPermissions = useServerFn(getRecordPermissions);
  const { data } = useQuery({ queryKey: ["record-permissions"], queryFn: () => fetchPermissions() });
  return data ?? { canDelete: false, restrictedPrivileges: [] as string[], canEdit: true, canIssue: true, canDownload: true };
}
