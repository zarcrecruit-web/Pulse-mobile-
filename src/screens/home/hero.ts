// Pure helpers for Home's Recovery hero and Strain/Sleep cards (spec §7.29). Components compute nothing else.
import type { HomeVM } from "@/queries/types";

/** A 6 px bar's fill: 0 for a missing value, otherwise value/100 clamped to 0..1 (Strain above 100 fills and still prints the real value). */
export function barFraction(value: number | null): number {
  if (value === null) return 0;
  return Math.min(Math.max(value / 100, 0), 1);
}

/** The vitals that have a value, rounded, in the order given; a missing vital is left out of the line. */
export function vitalParts(vitals: HomeVM["dials"]["vitals"]): { key: "hrv" | "rhr"; value: number; usual: number | null }[] {
  return vitals.flatMap((v) => (v.metric.value === null ? [] : [{ key: v.key, value: Math.round(v.metric.value), usual: v.usual }]));
}
