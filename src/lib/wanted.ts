import { z } from "zod";

export const wantedLevelSchema = z
  .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
  .nullable()
  .optional();

export function wantedLabel(level: number | null | undefined): string {
  return level !== null && level !== undefined && level >= 1 && level <= 5
    ? `Wanted · Level ${level}`
    : "Not wanted";
}

export function wantedClass(level: number | null | undefined): string {
  return level !== null && level !== undefined && level >= 1 && level <= 5
    ? `wanted-level-${level}`
    : "";
}
