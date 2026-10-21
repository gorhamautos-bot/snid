import { z } from "zod";

export const TICKET_STATUSES = ["unpaid", "paid", "contested", "dismissed"] as const;
export const REPORT_STATUSES = ["open", "under_investigation", "closed"] as const;
export const REPORT_ROLES = ["subject", "suspect", "victim", "witness", "complainant"] as const;
export const REPORT_TYPES = ["Theft", "Assault", "Traffic accident", "Disturbance", "Missing person", "Fraud", "Property damage", "Other"] as const;
export const TRAFFIC_VIOLATIONS = ["Speeding", "Reckless driving", "Careless driving", "Running a red light", "No driver license", "Expired plate", "No seat belt", "Illegal parking", "Phone use while driving", "Driving without insurance", "Overloading", "Other"] as const;
export const TICKET_ENHANCEMENTS = ["Reckless driving", "Careless driving", "Driving without insurance", "Overloading", "Phone use while driving"] as const;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date");
const optionalText = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));
const optionalTime = z.union([z.string(), z.undefined()]).optional().transform((v, ctx) => {
  const s = (v ?? "").trim();
  if (!s) return null;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s)) { ctx.addIssue({ code: "custom", message: "Enter a valid time" }); return z.NEVER; }
  return s;
});
const optionalSpeed = z.union([z.number(), z.string()]).optional().transform((v, ctx) => {
  if (v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isInteger(n) || n <= 0 || n > 400) { ctx.addIssue({ code: "custom", message: "Speed must be a whole number between 1 and 400" }); return z.NEVER; }
  return n;
});

/** Combine a 12-hour clock selection (1–12, minutes, AM/PM) into a saved "HH:MM" time. */
export const combineAmPm = (hour: string, minute: string, period: string) => {
  if (!hour || !minute || !period) return null;
  const h = Number(hour);
  if (!Number.isInteger(h) || h < 1 || h > 12 || !/^\d{2}$/.test(minute)) return null;
  return `${String((h % 12) + (period === "PM" ? 12 : 0)).padStart(2, "0")}:${minute}`;
};

/** Display a saved "HH:MM" time as "h:MM AM/PM". */
export const toTimeAmPm = (time: string | null | undefined) => {
  if (!time) return null;
  const [h, m] = time.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h > 23 || m > 59) return null;
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

/** Speeding tickets must record both the posted limit and the measured speed. */
export const isSpeedingViolation = (violation: string) => /^speed/i.test(violation.trim());

export const trafficTicketInputSchema = z.object({
  person_id: z.string().uuid(),
  violation: z.string().trim().min(1, "Violation is required").max(200),
  violation_date: isoDate,
  violation_time: optionalTime,
  location: optionalText(200),
  plate_number: optionalText(40),
  registration_number: optionalText(40),
  fine_amount: z.union([z.number(), z.string()]).optional().transform((v, ctx) => {
    if (v === undefined || v === "") return null;
    const n = typeof v === "number" ? v : Number(v);
    if (!Number.isFinite(n) || n < 0) { ctx.addIssue({ code: "custom", message: "Fine must be zero or more" }); return z.NEVER; }
    return Math.round(n * 100) / 100;
  }),
  officer_name: optionalText(120),
  officer_badge: optionalText(40),
  speed_limit: optionalSpeed,
  recorded_speed: optionalSpeed,
  enhancement: z.union([z.enum(TICKET_ENHANCEMENTS), z.literal(""), z.undefined()]).optional().transform((v) => (v ? v : null)),
  status: z.enum(TICKET_STATUSES).default("unpaid"),
  notes: optionalText(2000),
}).superRefine((data, ctx) => {
  if (isSpeedingViolation(data.violation)) {
    if (data.speed_limit == null) ctx.addIssue({ code: "custom", path: ["speed_limit"], message: "Enter the posted speed limit" });
    if (data.recorded_speed == null) ctx.addIssue({ code: "custom", path: ["recorded_speed"], message: "Enter the speed the driver was going" });
  }
});

export const policeReportInputSchema = z.object({
  person_id: z.string().uuid(),
  report_type: z.string().trim().min(1, "Report type is required").max(120),
  incident_date: isoDate,
  location: optionalText(200),
  person_role: z.enum(REPORT_ROLES).default("subject"),
  summary: z.string().trim().min(1, "Summary is required").max(5000),
  officer_name: optionalText(120),
  status: z.enum(REPORT_STATUSES).default("open"),
});

export const incidentLabel = (value: string) => value.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
