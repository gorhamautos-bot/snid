import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listRecordChanges } from "@/lib/record-access.functions";
import { changedFields } from "@/lib/record-history";

const names: Record<string, string> = { criminal_records: "Criminal record", vehicles: "Vehicle", people: "Personal details", person_files: "Document", family_relationships: "Family relationship", case_status_history: "Case timeline", courts: "Court" };
const labels: Record<string, string> = { jurisdiction: "Court Names", sentence: "Sentence Date (Jail Time)" };

export function RecordChangeHistory({ personId, caseId }: { personId?: string; caseId?: string }) {
  const fetchChanges = useServerFn(listRecordChanges);
  const { data = [], isPending, isError } = useQuery({ queryKey: ["record-changes", personId, caseId], queryFn: () => fetchChanges({ data: { personId, caseId } }) });
  return <section className="mt-8">
    <h2 className="text-lg font-semibold">Change history</h2>
    {isPending ? <p className="mt-3 text-sm text-muted-foreground">Loading changes…</p> : isError ? <p className="mt-3 text-sm text-destructive">Could not load change history.</p> : data.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No changes recorded yet.</p> :
      <ol className="mt-3 divide-y divide-border">
        {data.map((change) => <li key={change.id} className="py-4 text-sm">
          <p className="font-medium">{names[change.table_name] ?? change.table_name} · {change.action === "UPDATE" ? "Edited" : change.action === "DELETE" ? "Deleted" : "Added"}</p>
          <p className="mt-1 text-xs text-muted-foreground">{change.changed_by_name} · {new Date(change.changed_at).toLocaleString()}</p>
          <dl className="mt-2 space-y-1">
            {changedFields(change.before_values, change.after_values).map((field) => <div key={field.field} className="grid gap-1 sm:grid-cols-[180px_1fr]">
              <dt className="capitalize text-muted-foreground">{labels[field.field] ?? field.field.replaceAll("_", " ")}</dt>
              <dd className="min-w-0 whitespace-pre-wrap break-words">{String(field.before ?? "Not set")} → {String(field.after ?? "Not set")}</dd>
            </div>)}
          </dl>
        </li>)}
      </ol>}
  </section>;
}