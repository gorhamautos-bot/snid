import { z } from "zod";

export const wantedLevelSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable().optional();

export function wantedLabel(level: number | null | undefined): string {
  return level === 1 || level === 2 || level === 3 ? `Wanted · Level ${level}` : "Not wanted";
}

export function wantedClass(level: number | null | undefined): string {
  return level === 1 || level === 2 || level === 3 ? `wanted-level-${level}` : "";
}