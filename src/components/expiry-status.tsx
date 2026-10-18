import { expiryStatus } from "@/lib/expiry-status";

export function ExpiryStatusNotice({ label, date }: { label: string; date: string | null | undefined }) {
  const { state, days } = expiryStatus(date);
  const count = Math.abs(days ?? 0);
  const unit = count === 1 ? "day" : "days";
  const text = state === "unknown" ? "Expiry date not set"
    : state === "expired" ? `Expired · ${count} ${unit} ago`
    : state === "soon" ? days === 0 ? "Expiring today · 0 days left" : `Expiring soon · ${count} ${unit} left`
    : `Not expired · ${count} ${unit} left`;
  return <p className={`text-sm ${state === "expired" ? "font-semibold text-destructive" : state === "soon" ? "font-semibold text-renewal" : "text-muted-foreground"}`}><span className="font-medium">{label}:</span> {text}{date ? ` · ${date}` : ""}</p>;
}