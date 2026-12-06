import { describe, expect, it, vi } from "vitest";
import { DARK } from "./palette";
import { groundColorAt } from "./Ground";

vi.mock("react-native", () => ({ StyleSheet: { absoluteFill: {} }, View: "View" }));
vi.mock("./theme", () => ({ useTheme: () => ({}) }));

// A guard: Graphite's ground is flat (spec §2.6 v3), so a header's fade starts from the same colour at every height.
describe("the ground", () => {
  it("is flat at every height", () => {
    for (const y of [0, 270, 500, 740, 2000]) expect(groundColorAt(DARK, y)).toBe(DARK.background);
    expect(groundColorAt(DARK, 100, true)).toBe(DARK["ground-healthspan"]);
  });
});
