// The body map's data, pure: which outline paths draw which muscle, and a freshness level's colour. The outlines are
// MuscleMap's by Melih Colpan (MIT License, https://github.com/melihcolpan/MuscleMap), as Gym Coach ships them
// (assets/musclemap.json, copied from its site/musclemap.json). Gym Coach's renderer skips the finer sub-regions and
// draws the rotator cuff as part of the upper back; this does the same, so both apps show the same body.
import type { DataColor } from "@/lib/bands";
import { isMuscle, MUSCLES, type Muscle } from "@/core/strength/muscles";
import type { Sex } from "@/data/types";
import MM from "../../../assets/musclemap.json";

export type Level = "fresh" | "recovering" | "loaded";
export type Side = "front" | "back";
type Outline = { vb: number[]; p: Record<string, string[]> };

/** Sub-regions Gym Coach does not draw (site/index.html, MM_SKIP): their parent muscle covers them. */
export const MM_SKIP: ReadonlySet<string> = new Set(["upper-chest", "lower-chest", "inner-quad", "outer-quad", "hip-flexors", "upper-abs", "lower-abs", "front-deltoid", "rear-deltoid", "upper-trapezius", "lower-trapezius", "serratus", "rhomboids"]);

/** The source credit, shown on the Muscle Load page. */
export const CREDIT_URL = "https://github.com/melihcolpan/MuscleMap";

export type BodyPart = { id: string; muscle: Muscle | null; kind: "muscle" | "skin" | "hair"; d: string[] };

const host = (id: string) => (id === "rotator-cuff" ? "upper-back" : id);

/** One side of the body for the profile's sex: its viewBox and the parts to draw, in the file's order. */
export function bodySide(sex: Sex, side: Side): { vb: [number, number, number, number]; parts: BodyPart[] } {
  const g = (MM as unknown as Record<"m" | "f", Record<Side, Outline>>)[sex === "female" ? "f" : "m"][side];
  const parts: BodyPart[] = [];
  for (const [id, d] of Object.entries(g.p)) {
    if (MM_SKIP.has(id)) continue;
    const h = host(id);
    const muscle = isMuscle(h) ? h : null;
    parts.push({ id, muscle, kind: muscle ? "muscle" : id === "hair" ? "hair" : "skin", d });
  }
  return { vb: g.vb as [number, number, number, number], parts };
}

/** Paths per muscle over both sides. */
export function pathCounts(sex: Sex): Record<Muscle, number> {
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const side of ["front", "back"] as const) for (const p of bodySide(sex, side).parts) if (p.muscle) out[p.muscle] += p.d.length;
  return out;
}

/** A muscle's fill: fresh green, recovering amber, loaded red; no level (no sets to judge from) muted. */
export function fillFor(level: Level | null): DataColor {
  return level === "fresh" ? "optimal" : level === "recovering" ? "warning" : level === "loaded" ? "recovery-red" : "muted";
}
