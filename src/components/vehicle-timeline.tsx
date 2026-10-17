import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getPerson } from "@/lib/people.functions";
import { buildVehicleTimeline } from "@/lib/vehicle-timeline";
import { caseStatusBadgeClass } from "@/lib/utils";

type Props = {
  personId: string; caseId: string;
  history: { id: string; status: string | null; status_date: string | null; created_at: string; entry_type: string }[];
};

export function VehicleTimeline({ personId, caseId, history }: Props) {
  const fetchPerson = useServerFn(getPerson);
  const { data } = useSuspenseQuery({ queryKey: ["person", personId], queryFn: () => fetchPerson({ data: { id: personId } }) });
  const entries = buildVehicleTimeline(personId, data.vehicles, data.records, caseId, history);
  return (
    <section className="mt-10" aria-labelledby="vehicle-timeline-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="vehicle-timeline-heading" className="text-lg font-semibold">Vehicle timeline</h2>
        <Link to="/people/$id" params={{ id: personId }} hash="vehicles" className="text-sm font-medium text-primary hover:underline">{data.person.full_name} · View profile</Link>
      </div>
      {entries.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No vehicles recorded for this person.</p> : (
        <ol className="relative mt-4 space-y-6 border-l border-border pl-6">
          {entries.map((entry) => (
            <li key={entry.key} className="relative">
              <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-card bg-primary" />
              <p className="text-xs font-semibold text-muted-foreground">{entry.date.slice(0, 10)} · {entry.kind}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{[entry.vehicle.make, entry.vehicle.model].filter(Boolean).join(" ") || "Vehicle"}{entry.vehicle.plate_number ? ` · ${entry.vehicle.plate_number}` : ""}</h3>
                <span className={caseStatusBadgeClass(entry.status)}>{entry.status || "No linked case status"}</span>
              </div>
              <p className="mt-1 break-words text-sm text-muted-foreground">Court Names: {entry.court || "Not entered"}</p>
              <p className="break-words text-sm text-muted-foreground">Case number: {entry.caseId ? <Link to="/cases/$id" params={{ id: entry.caseId }} className="font-medium text-primary hover:underline">{entry.caseNumber}</Link> : entry.caseNumber || "Not linked"}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}