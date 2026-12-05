// runSync's Gym Coach step: a failing import is a warning, and the pipeline still runs.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ AppState: { currentState: "active", addEventListener: vi.fn() } }));
vi.mock("../../modules/pulse-widgets", () => ({ widgetEpoch: vi.fn(() => null) }));
vi.mock("@/widgets/publish", () => ({ refreshWidgets: vi.fn() }));
vi.mock("./log", () => ({ appendLog: vi.fn() }));
vi.mock("@/data/db", () => ({ openStore: vi.fn() }));
vi.mock("@/health/sync", () => ({ syncHealthConnect: vi.fn() }));
vi.mock("@/health/connect", () => ({ skippedTypes: () => [] }));
vi.mock("@/health/dataGaps", () => ({ runDataGapChecks: vi.fn() }));
vi.mock("@/lib/perf", () => ({ timed: (_n: string, f: () => unknown) => f() }));
vi.mock("@/lib/telemetry", () => ({
  errorKind: () => "x",
  log: vi.fn(async () => {}),
  report: vi.fn(async () => {}),
  reportError: vi.fn(async () => {}),
  traced: (_n: string, _a: unknown, f: () => unknown) => f(),
}));
vi.mock("@/lib/yield", () => ({ setForeground: vi.fn() }));
vi.mock("@/pipeline", () => ({ runPipeline: vi.fn(async () => {}) }));
vi.mock("./alerts", () => ({ notifyAfterRun: vi.fn(async () => {}) }));
vi.mock("./maintenance", () => ({ maintainStorage: vi.fn(async () => {}) }));
vi.mock("./lock", () => ({ takeLock: vi.fn(async () => ({ taken: true })), releaseLock: vi.fn(async () => {}), waitForLock: vi.fn() }));
vi.mock("@/gym/syncGym", () => ({ syncGym: vi.fn() }));

import { openMemoryStore } from "@/data/memory";
import type { Profile } from "@/data/types";
import { syncHealthConnect } from "@/health/sync";
import { syncGym } from "@/gym/syncGym";
import { runPipeline } from "@/pipeline";
import { runSync } from "./runSync";

const run = (source: "demo" | "health_connect" = "health_connect") => runSync(openMemoryStore(), {} as Profile, source, { timeZone: "UTC", owner: "app" });

describe("runSync gym step", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(syncHealthConnect).mockResolvedValue({ counts: {}, warnings: [] } as never);
  });
  it("still scores and returns the warning when the import fails", async () => {
    vi.mocked(syncGym).mockResolvedValue({ ran: false, days: 0, warning: "gym:unauthorized" });
    const r = await run();
    expect(r.ran).toBe(true);
    expect(r.warnings).toContain("gym:unauthorized");
    expect(runPipeline).toHaveBeenCalledTimes(1);
  });

  it("still scores when the import throws", async () => {
    vi.mocked(syncGym).mockRejectedValue(new Error("boom"));
    const r = await run();
    expect(r.ran).toBe(true);
    expect(runPipeline).toHaveBeenCalledTimes(1);
  });

  it("skips the import in demo mode, which shows no gym data", async () => {
    const r = await run("demo");
    expect(r.ran).toBe(true);
    expect(syncGym).not.toHaveBeenCalled();
    expect(runPipeline).toHaveBeenCalledTimes(1);
  });
});
