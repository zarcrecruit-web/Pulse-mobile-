import { recoveryBand } from "@/core/engine/recovery";
import { fromWall } from "@/lib/time";
import { READY_HOUR } from "./constants";
import { freshnessAt } from "./freshness";
import type { SessionLoad } from "./load";
import { MUSCLES, type Muscle } from "./muscles";

export type Group = "push" | "pull" | "legs" | "core";
export const GROUPS: Record<Group, Muscle[]> = {
  push: ["chest", "deltoids", "triceps"],
  pull: ["upper-back", "trapezius", "biceps", "forearm"],
  legs: ["quadriceps", "hamstring", "gluteal", "calves", "adductors"],
  core: ["abs", "obliques", "lower-back"],
};
const GROUP_ORDER: Group[] = ["push", "pull", "legs", "core"];

export type Verdict = "ready" | "light" | "rest";
export type Readiness = {
  verdict: Verdict | null;
  reason: "no_recovery" | null;
  recovery: number | null;
  fresh: Muscle[];
  recovering: Muscle[];
  loaded: Muscle[];
  suggest: Group | null;
};

const VERDICT = { high: "ready", medium: "light", low: "rest" } as const;

/** Ready to train, evaluated at READY_HOUR local on `day`; only sessions at or before that instant count. */
export function readiness(sessions: SessionLoad[], recovery: number | null, day: string, timeZone: string): Readiness {
  const ts = fromWall(`${day}T${String(READY_HOUR).padStart(2, "0")}:00`, timeZone);
  const fresh: Muscle[] = [];
  const recovering: Muscle[] = [];
  const loaded: Muscle[] = [];
  const lastDay = new Map<Muscle, string | null>();
  for (const m of MUSCLES) {
    const f = freshnessAt(sessions, m, ts);
    (f.level === "fresh" ? fresh : f.level === "recovering" ? recovering : loaded).push(m);
    lastDay.set(m, f.lastDay);
  }
  const verdict = recovery === null ? null : VERDICT[recoveryBand(recovery)];

  let suggest: Group | null = null;
  if (verdict === "ready" || verdict === "light") {
    let oldest: string | null | undefined;
    for (const g of GROUP_ORDER) {
      if (!GROUPS[g].every((m) => fresh.includes(m))) continue;
      let last: string | null = null;
      for (const m of GROUPS[g]) {
        const d = lastDay.get(m) ?? null;
        if (d !== null && (last === null || d > last)) last = d;
      }
      // null (never trained) is older than any day; strict comparison keeps GROUPS order on ties.
      if (oldest === undefined || (last === null ? oldest !== null : oldest !== null && last < oldest)) {
        oldest = last;
        suggest = g;
      }
    }
  }
  return { verdict, reason: recovery === null ? "no_recovery" : null, recovery, fresh, recovering, loaded, suggest };
}
