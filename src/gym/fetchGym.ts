// Reads the owner's training days from Gym Coach (site/pulse.php). The key goes in the Authorization header only: never
// in the URL (it would reach the server's logs), an error or telemetry.
import { GymError } from "./error";
import { parseGymPayload, type GymPayload } from "./payload";

export { GymError } from "./error";
export type { GymPayload } from "./payload";

const BASE_URL = "https://gym.zarc.qa/pulse.php";
const TIMEOUT_MS = 15_000;

/** The days from `from` to `to` (YYYY-MM-DD). Throws GymError: unauthorized, rate_limited, http_<status>, offline, bad_payload. */
export async function fetchGym(key: string, from: string, to: string): Promise<GymPayload> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const url = `${BASE_URL}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    let res: Response;
    try {
      res = await fetch(url, { headers: { Authorization: `Bearer ${key}`, Accept: "application/json" }, signal: ctl.signal });
    } catch {
      throw new GymError("offline");
    }
    if (res.status === 401) throw new GymError("unauthorized");
    if (res.status === 429) throw new GymError("rate_limited");
    if (!res.ok) throw new GymError(`http_${res.status}`);
    let json: unknown;
    try {
      json = await res.json();
    } catch {
      throw new GymError("bad_payload");
    }
    return parseGymPayload(json, Math.floor(Date.now() / 1000));
  } finally {
    clearTimeout(timer);
  }
}
