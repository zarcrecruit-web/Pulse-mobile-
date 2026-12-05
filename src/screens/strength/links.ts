// The strength pages' links and the Gym Coach error sentence, shared by the screens, the activity rows and Settings.
import { i18n } from "@/i18n/config";

export const STRENGTH_HREF = "/strength";
export const PROGRESS_HREF = "/strength/progress";
export const gymDayHref = (day: string) => `/strength/day/${day}`;
export const exerciseHref = (key: string) => `/strength/exercise/${encodeURIComponent(key)}`;

const KNOWN = new Set(["unauthorized", "rate_limited", "offline", "bad_payload"]);

/** A GymError code (`unauthorized`, `http_503`, …) as the person's sentence; http_<n> and unknown codes share one each. */
export function gymErrorText(code: string): string {
  const key = KNOWN.has(code) ? code : /^http_\d+$/.test(code) ? "http" : "unknown";
  return i18n.t(`strength:error.${key as "unknown"}`);
}

/** A sync warning as shown: `gym:<code>` through the Gym Coach sentences, anything else as it is. */
export const warningText = (w: string) => (w.startsWith("gym:") ? gymErrorText(w.slice(4)) : w);
