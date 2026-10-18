import { identificationExpiryLabel } from "@/lib/identification";

export function IdentificationExpiry({ date }: { date: string | null | undefined }) {
  const label = identificationExpiryLabel(date);
  if (!label) return null;
  return <p role="status" className="mt-1 text-sm font-semibold text-destructive">{label}</p>;
}