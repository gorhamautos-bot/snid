import { expiryStatus } from "@/lib/expiry-status";
import { daysSincePlateExpired, isPlateExpired } from "@/lib/plate-status";
import { caseStatusBadgeClass } from "@/lib/utils";
import type { CriminalRecordRow, VehicleRow } from "@/lib/people.functions";

type PersonIdent = {
  national_id: string | null;
  national_id_expiry_date: string | null;
  driver_license_number: string | null;
  driver_license_expiry_date: string | null;
};

type StatusLine = { text: string; className: string } | null;

/** Shared wording so the summary matches the expiry notices used elsewhere. */
function expiryLine(date: string | null | undefined): StatusLine {
  const { state, days } = expiryStatus(date);
  const count = Math.abs(days ?? 0);
  const unit = count === 1 ? "day" : "days";
  if (state === "expired") return { text: `Expired · ${count} ${unit} ago`, className: "text-destructive" };
  if (state === "soon") return { text: days === 0 ? "Expiring today · 0 days left" : `Expiring soon · ${count} ${unit} left`, className: "text-renewal" };
  if (state === "valid") return { text: `Active · ${count} ${unit} left`, className: "text-primary" };
  return null;
}

function isActiveCase(status: string | null | undefined): boolean {
  return (status ?? "").trim().toUpperCase() !== "CLOSED";
}

export function ActiveSummary({
  person,
  vehicles,
  records,
}: {
  person: PersonIdent;
  vehicles: VehicleRow[];
  records: CriminalRecordRow[];
}) {
  const identifications = [
    { label: "ID Number (NIRA)", number: person.national_id, expiry: person.national_id_expiry_date },
    { label: "Driver License", number: person.driver_license_number, expiry: person.driver_license_expiry_date },
  ];
  const activeCases = records.filter((r) => isActiveCase(r.status));
  const closedCount = records.length - activeCases.length;
  return (
    <section aria-labelledby="active-summary-heading" className="mt-6 overflow-hidden rounded-xl border border-border bg-card">
      <h2 id="active-summary-heading" className="border-b border-border bg-secondary px-5 py-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        Currently active
      </h2>
      <ul className="divide-y divide-border">
        {identifications.map((ident) => {
          const status = expiryLine(ident.expiry);
          return (
            <li key={ident.label} className="grid gap-1 px-5 py-3 sm:grid-cols-[220px_1fr] sm:gap-4">
              <span className="text-sm font-medium">{ident.label}</span>
              <span className="flex flex-wrap items-baseline gap-x-3 text-sm">
                {ident.number ? <span className="font-semibold">{ident.number}</span> : <span className="text-muted-foreground">Not set</span>}
                {status && <span className={`font-medium ${status.className}`}>{status.text}</span>}
                {!status && ident.number && <span className="text-muted-foreground">No expiry date set</span>}
              </span>
            </li>
          );
        })}
        <li className="grid gap-1 px-5 py-3 sm:grid-cols-[220px_1fr] sm:gap-4">
          <span className="text-sm font-medium">{vehicles.length === 1 ? "Current vehicle" : "Current vehicles"}</span>
          <span className="flex flex-col gap-2 text-sm">
            {vehicles.length === 0 ? (
              <span className="text-muted-foreground">No vehicles recorded</span>
            ) : (
              vehicles.map((v) => {
                const name = [v.year, v.make, v.model].filter(Boolean).join(" ") || "Vehicle";
                const plateStatus = expiryLine(v.plate_expiry_date);
                const expiredDays = daysSincePlateExpired(v.plate_expiry_date);
                const expired = isPlateExpired(v.plate_expiry_date);
                return (
                  <span key={v.id} className="flex flex-wrap items-baseline gap-x-3">
                    <span className="font-semibold">{name}</span>
                    {v.plate_number && <span className="text-muted-foreground">Plate {v.plate_number}</span>}
                    {plateStatus && <span className={`font-medium ${plateStatus.className}`}>{expired ? `Plate ${plateStatus.text}${expiredDays === 1 ? "" : ""}` : `Plate ${plateStatus.text}`}</span>}
                    {!plateStatus && <span className="text-muted-foreground">No plate expiry date set</span>}
                  </span>
                );
              })
            )}
          </span>
        </li>
        <li className="grid gap-1 px-5 py-3 sm:grid-cols-[220px_1fr] sm:gap-4">
          <span className="text-sm font-medium">{activeCases.length === 1 ? "Active case" : "Active cases"}</span>
          <span className="flex flex-col gap-2 text-sm">
            {activeCases.length === 0 ? (
              <span className="text-muted-foreground">
                No active cases{closedCount > 0 ? ` · ${closedCount} closed` : ""}
              </span>
            ) : (
              <>
                {activeCases.map((r) => (
                  <span key={r.id} className="flex flex-wrap items-baseline gap-x-3">
                    {r.case_number && <span className="font-semibold">{r.case_number}</span>}
                    <span>{r.offense}</span>
                    {r.status && <span className={caseStatusBadgeClass(r.status)}>{r.status}</span>}
                  </span>
                ))}
                {closedCount > 0 && <span className="text-muted-foreground">{closedCount} closed case{closedCount === 1 ? "" : "s"} not shown</span>}
              </>
            )}
          </span>
        </li>
      </ul>
    </section>
  );
}
