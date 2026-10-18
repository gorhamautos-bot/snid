import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { getPerson } from "@/lib/people.functions";
import { buildVehicleTimeline } from "@/lib/vehicle-timeline";
import { daysSincePlateExpired, isPlateExpired } from "@/lib/plate-status";
import { caseStatusBadgeClass } from "@/lib/utils";
import { listRecordChanges } from "@/lib/record-access.functions";
import { Button } from "@/components/ui-bits";
import { VehicleEditForm } from "@/components/record-edit-form";
import { SavedRecordEditButton } from "@/components/record-actions";

const fieldLabels: Record<string, string> = { jurisdiction: "Court Names", case_number: "Case number", plate_number: "License plate", status: "Status", plate_renew_date: "Plate Renew Date", plate_expiry_date: "Expiring Date" };

type Props = {
  personId: string; caseId: string;
  history: { id: string; status: string | null; status_date: string | null; created_at: string; entry_type: string }[];
};

export function VehicleTimeline({ personId, caseId, history }: Props) {
  const fetchPerson = useServerFn(getPerson);
  const fetchChanges = useServerFn(listRecordChanges);
  const { data } = useSuspenseQuery({ queryKey: ["person", personId], queryFn: () => fetchPerson({ data: { id: personId } }) });
  const { data: changes } = useSuspenseQuery({ queryKey: ["record-changes", personId, undefined], queryFn: () => fetchChanges({ data: { personId } }) });
  const [ownership, setOwnership] = useState<"" | "current" | "previous">("");
  const [addOpen, setAddOpen] = useState(false);
  const entries = buildVehicleTimeline(personId, data.vehicles, data.records, caseId, history, changes)
    .filter((entry) => (ownership === "current" ? !entry.deleted : ownership === "previous" ? entry.deleted : true));
  return (
    <section className="mt-10" aria-labelledby="vehicle-timeline-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="vehicle-timeline-heading" className="text-lg font-semibold">Vehicle timeline</h2>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => setAddOpen(true)}>+ Add vehicle</Button>
          <label htmlFor="vehicle-timeline-ownership" className="text-sm text-muted-foreground">Show</label>
          <select
            id="vehicle-timeline-ownership"
            value={ownership}
            onChange={(e) => setOwnership(e.target.value as "" | "current" | "previous")}
            className="h-9 rounded-md border border-border bg-card px-3 text-sm"
          >
            <option value="">All vehicles</option>
            <option value="current">Current Vehicle</option>
            <option value="previous">Previous Vehicle</option>
          </select>
          <Link to="/people/$id" params={{ id: personId }} className="text-sm font-medium text-primary hover:underline">{data.person.full_name} · View profile</Link>
        </div>
      </div>
      {entries.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">{ownership === "current" ? "No current vehicles for this person." : ownership === "previous" ? "No previous vehicles for this person." : "No vehicles recorded for this person."}</p> : (
        <ol className="relative mt-4 space-y-6 border-l border-border pl-6">
          {entries.map((entry) => {
            const plateExpired = isPlateExpired(entry.vehicle.plate_expiry_date);
            const expiredDays = daysSincePlateExpired(entry.vehicle.plate_expiry_date);
            return (
            <li key={entry.key} className="relative">
              <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-card bg-primary" />
              <p className="text-xs font-semibold text-muted-foreground"><time dateTime={entry.date}>{entry.date.length > 10 ? new Date(entry.date).toLocaleString() : entry.date}</time> · {entry.kind}{entry.actor ? ` · ${entry.actor}` : ""}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{[entry.vehicle.make, entry.vehicle.model].filter(Boolean).join(" ") || "Vehicle"}{entry.vehicle.plate_number ? ` · ${entry.vehicle.plate_number}` : ""}</h3>
                {entry.status && <span className={caseStatusBadgeClass(entry.status)}>{entry.status}</span>}
                {entry.deleted && <span className="text-xs font-medium text-destructive">Deleted vehicle</span>}
                {plateExpired && <span className="rounded-md bg-destructive px-2 py-0.5 text-xs font-medium text-destructive-foreground">Plate expired · {expiredDays} day{expiredDays === 1 ? "" : "s"} since</span>}
                {data.vehicles.some((v) => v.id === entry.vehicle.id) && <SavedRecordEditButton personId={personId} recordId={entry.vehicle.id} kind="vehicle" />}
              </div>
              <p className="mt-1 break-words text-sm text-muted-foreground">Court Names: {entry.court || "Not entered"}</p>
              <p className={plateExpired ? "break-words text-sm font-medium text-destructive" : "break-words text-sm text-muted-foreground"}>Plate Renew Date: {entry.vehicle.plate_renew_date || "Not entered"} · Expiring Date: {entry.vehicle.plate_expiry_date || "Not entered"}{plateExpired ? " · Plate expired" : ""}</p>
              <p className="break-words text-sm text-muted-foreground">Case number: {entry.caseId ? <Link to="/cases/$id" params={{ id: entry.caseId }} className="font-medium text-primary hover:underline">{entry.caseNumber}</Link> : entry.caseNumber || "Not linked"}</p>
              <p className="mt-1 text-xs text-muted-foreground">Last vehicle update: {new Date(entry.lastUpdated).toLocaleString()}</p>
              {entry.fields.length > 0 && <dl className="mt-2 space-y-1 text-sm">{entry.fields.map((field) => <div key={field.field} className="grid gap-1 sm:grid-cols-[160px_1fr]">
                <dt className="capitalize text-muted-foreground">{fieldLabels[field.field] ?? field.field.replaceAll("_", " ")}</dt>
                <dd className="min-w-0 whitespace-pre-wrap break-words">{String(field.before ?? "Not set")} → {String(field.after ?? "Not set")}</dd>
              </div>)}</dl>}
            </li>
            );
          })}
        </ol>
      )}
      <VehicleEditForm personId={personId} open={addOpen} onClose={() => setAddOpen(false)} />
    </section>
  );
}