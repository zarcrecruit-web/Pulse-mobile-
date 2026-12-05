import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchGym, GymError } from "./fetchGym";

const body = { ok: true, v: 1, from: "2026-11-01", to: "2026-12-05", days: [{ date: "2026-11-29", plan: "training", make_up_of: null, exercises: [{ key: "a", name: "A", primary: ["chest"], secondary: [], sets: [[8.8, 12]] }] }] };
const reply = (status: number, json: unknown = body) => new Response(JSON.stringify(json), { status });
const codeOf = async (p: Promise<unknown>) => p.then(() => null, (e: GymError) => e.code);

beforeEach(() => void vi.stubGlobal("fetch", vi.fn()));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const mocked = () => vi.mocked(fetch);

describe("fetchGym", () => {
  it("sends the key as a bearer header, never in the URL", async () => {
    mocked().mockResolvedValue(reply(200));
    const p = await fetchGym("secretkey", "2026-11-01", "2026-12-05");
    const [url, init] = mocked().mock.calls[0]!;
    expect(String(url)).toBe("https://gym.zarc.qa/pulse.php?from=2026-11-01&to=2026-12-05");
    expect(String(url)).not.toContain("secretkey");
    expect((init!.headers as Record<string, string>).Authorization).toBe("Bearer secretkey");
    expect(p.days[0]!.sets[0]!.kg).toBe(8.8);
  });

  it("codes the failures", async () => {
    mocked().mockResolvedValueOnce(reply(401));
    expect(await codeOf(fetchGym("k", "a", "b"))).toBe("unauthorized");
    mocked().mockResolvedValueOnce(reply(429));
    expect(await codeOf(fetchGym("k", "a", "b"))).toBe("rate_limited");
    mocked().mockResolvedValueOnce(reply(500));
    expect(await codeOf(fetchGym("k", "a", "b"))).toBe("http_500");
    mocked().mockRejectedValueOnce(new TypeError("Network request failed"));
    expect(await codeOf(fetchGym("k", "a", "b"))).toBe("offline");
    mocked().mockResolvedValueOnce(reply(200, { ok: true, v: 2, days: [] }));
    expect(await codeOf(fetchGym("k", "a", "b"))).toBe("bad_payload");
    mocked().mockResolvedValueOnce(new Response("<html>", { status: 200 }));
    expect(await codeOf(fetchGym("k", "a", "b"))).toBe("bad_payload");
  });

  it("never puts the key in an error", async () => {
    mocked().mockRejectedValueOnce(new Error("failed for secretkey"));
    const e = await fetchGym("secretkey", "a", "b").catch((x: GymError) => x);
    expect(String((e as GymError).message)).not.toContain("secretkey");
  });

  it("aborts after 15 s as offline", async () => {
    vi.useFakeTimers();
    mocked().mockImplementation(
      (_u, init) => new Promise((_res, rej) => init!.signal!.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")))),
    );
    const p = codeOf(fetchGym("k", "a", "b"));
    await vi.advanceTimersByTimeAsync(14_999);
    expect(mocked().mock.calls[0]![1]!.signal!.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await p).toBe("offline");
  });
});
