import { AlertTriangle } from "lucide-react";
import { identificationDaysUntilRenewal, identificationExpiryLabel } from "@/lib/identification";

export function IdentificationExpiry({ date, upcoming = true }: { date: string | null | undefined; upcoming?: boolean }) {
  const label = identificationExpiryLabel(date);
  const days = upcoming ? identificationDaysUntilRenewal(date) : null;
  if (!label && days !== null) return <p role="status" className="mt-1 flex items-start gap-2 text-sm font-semibold text-renewal"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span>{days === 0 ? "Expires today" : `Expires in ${days} day${days === 1 ? "" : "s"}`} · Renewal due</span></p>;
  if (!label) return null;
  return <p role="status" className="mt-1 text-sm font-semibold text-destructive">{label}</p>;
}

export function PersonIdentificationAlerts({ person }: { person: { national_id_expiry_date: string | null; driver_license_expiry_date: string | null } }) {
  const alerts = [
    { name: "NIRA", date: person.national_id_expiry_date },
    { name: "Driver License", date: person.driver_license_expiry_date },
  ].filter(({ date }) => identificationDaysUntilRenewal(date) !== null || identificationExpiryLabel(date));
  if (!alerts.length) return null;
  return <div className="space-y-2" aria-label="Identification renewal alerts">{alerts.map(({ name, date }) => <div key={name}><p className="text-sm font-semibold">{name}</p><IdentificationExpiry date={date} /></div>)}</div>;
}
