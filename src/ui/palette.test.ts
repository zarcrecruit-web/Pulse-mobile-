import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { alpha, contrast, mix, parseColor, resolveCss } from "./color";
import { BLACK, DARK, LIGHT, VALUES } from "./palette";

const css = readFileSync(new URL("../../global.css", import.meta.url), "utf8");
const block = (selector: string) => {
  const open = css.indexOf(`\n${selector} {`);
  return css.slice(css.indexOf("{", open) + 1, css.indexOf("}", open));
};
const vars = (b: string) => Object.fromEntries([...b.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map(([, n, v]) => [n, v.trim()]));

/**
 * global.css stores "R G B" channels or rgb(r g b / a); palette.ts stores "#rrggbb" or "rgba(r, g, b, a)". A shadow
 * keeps its syntax with each rgb() in the comma form; a number is a number.
 */
const rgba = (v: string) => v.replace(/rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/g, "rgba($1, $2, $3, $4)");
function asPalette(v: string) {
  if (/^\d+ \d+ \d+$/.test(v)) return `#${v.split(" ").map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;
  return rgba(v);
}
const asValue = (v: string) => (/^-?[\d.]+$/.test(v) ? Number(v) : rgba(v));

describe("global.css and palette.ts hold the same tokens", () => {
  for (const [name, selector, palette] of [["light", ":root", LIGHT], ["dark", ".dark:root", DARK]] as const) {
    it(`${name}: every token matches`, () => {
      const values: Record<string, unknown> = VALUES[name];
      const entries = Object.entries(vars(block(selector)));
      expect(Object.fromEntries(entries.filter(([k]) => !(k in values)).map(([k, v]) => [k, asPalette(v)]))).toEqual(palette);
      expect(Object.fromEntries(entries.filter(([k]) => k in values).map(([k, v]) => [k, asValue(v)]))).toEqual(values);
    });
  }
  it("AMOLED black: the dark palette with .pure-black's tokens", () => {
    const ground = Object.fromEntries(Object.entries(vars(block(".pure-black"))).map(([k, v]) => [k, asPalette(v)]));
    expect(Object.keys(ground).every((k) => k in DARK)).toBe(true);
    expect(BLACK).toEqual({ ...DARK, ...ground });
  });
  it("both themes define the same names", () => {
    expect(Object.keys(LIGHT)).toEqual(Object.keys(DARK));
    expect(Object.keys(VALUES.light)).toEqual(Object.keys(VALUES.dark));
  });
});

describe("Graphite palette", () => {
  it("dark holds the Graphite values", () => {
    expect([DARK.background, DARK.card, DARK.border, DARK.foreground, DARK["accent-orange"], DARK.fresh, DARK.recovering, DARK.loaded])
      .toEqual(["#121416", "#1c1f22", "#2c3035", "#f2f2ef", "#ff8a3d", "#5cc8d6", "#f2c14e", "#ff6b4a"]);
    expect(DARK["background-top"]).toBe(DARK.background);
    expect(DARK["card-top"]).toBe(DARK.card);
  });
  it("light and black grounds", () => {
    expect([LIGHT.background, LIGHT.card, LIGHT.foreground, LIGHT["accent-orange"]]).toEqual(["#f3f4f5", "#ffffff", "#121416", "#b04a0b"]);
    expect([BLACK.background, BLACK.card]).toEqual(["#000000", "#0e1012"]);
  });
  const TEXT_ON = [
    ["foreground", "background"], ["foreground", "card"], ["foreground-secondary", "card"], ["muted-foreground", "card"],
    ["muted-foreground", "background"], ["accent-orange", "card"], ["on-accent", "accent-orange"], ["primary-foreground", "primary"],
    ["strain-text", "card"], ["recovery-red-text", "card"], ["optimal-text", "card"], ["warning-text", "card"],
    ["fresh", "card"], ["recovering", "card"], ["loaded", "card"],
    // Timeline chips: activity (bg-strain) and sleep (bg-sleep at 85 %, checked below) carry on-strain text and icons.
    ["on-strain", "strain"], ["on-strain", "sleep"],
  ] as const;
  for (const [name, p] of [["light", LIGHT], ["dark", DARK], ["black", BLACK]] as const)
    it(`${name}: every text pair meets 4.5:1`, () => {
      for (const [fg, bg] of TEXT_ON) expect(contrast(p[fg], p[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    });
  for (const [name, p] of [["light", LIGHT], ["dark", DARK], ["black", BLACK]] as const)
    it(`${name}: the sleep chip (85 % over a card) and the selected tab label (accent on a 10 % lens) meet 4.5:1`, () => {
      expect(contrast(p["on-strain"], mix(p.sleep, p.card, 0.85))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p["accent-orange"], mix(p["accent-orange"], p.card, 0.1))).toBeGreaterThanOrEqual(4.5);
    });
  for (const [name, p] of [["light", LIGHT], ["dark", DARK]] as const)
    it(`${name}: fresh, recovering and loaded differ in lightness`, () => {
      for (const [a, b] of [["fresh", "recovering"], ["recovering", "loaded"], ["fresh", "loaded"]] as const)
        expect(contrast(p[a], p[b]), `${a}/${b}`).toBeGreaterThanOrEqual(1.1);
    });
});

describe("named opacity tiers equal the alpha modifiers they replace", () => {
  const TIERS = [
    ["fill-faint", "foreground", 0.06],
    ["fill-hover", "foreground", 0.08],
    ["fill-pressed", "foreground", 0.1],
    ["foreground-body", "foreground", 0.85],
    ["card-peek", "card", 0.6],
    ["focus-ring", "foreground", 0.7],
    ["overlay-ring", "foreground", 0.1],
    ["popover-ring", "foreground", 0.08],
    ["alert-ring", "recovery-red", 0.6],
    ["warning-ring", "warning", 0.5],
  ] as const;
  for (const p of [LIGHT, DARK])
    for (const [tier, base, a] of TIERS) it(`${tier} = ${base} at ${a}`, () => expect(p[tier]).toBe(alpha(p[base], a)));
  it("skeleton: muted at 60 % in light, the text colour at 6 % in dark (dark muted is the card's own colour)", () => {
    expect(LIGHT.skeleton).toBe(alpha(LIGHT.muted, 0.6));
    expect(DARK.skeleton).toBe(alpha(DARK.foreground, 0.06));
  });
  it("input-fill: the input colour at 30 % in dark, nothing in light", () => {
    expect(DARK["input-fill"]).toBe(alpha(DARK.input, 0.3));
    expect(parseColor(LIGHT["input-fill"])[3]).toBe(0);
  });
});

describe("colour helpers", () => {
  it("parses hex and rgba", () => {
    expect(parseColor("#0093e7")).toEqual([0, 147, 231, 1]);
    expect(parseColor("rgba(255, 255, 255, 0.1)")).toEqual([255, 255, 255, 0.1]);
  });
  it("alpha and mix write what color-mix writes", () => {
    expect(alpha("#ffffff", 0.07)).toBe("rgba(255, 255, 255, 0.07)");
    expect(mix("#0093e7", "#ffffff", 0.78)).toBe("#38abec");
  });
  it("resolves var() and the two inline color-mix shapes", () => {
    expect(resolveCss("var(--recovery-green)", DARK)).toBe("#4fd1a5");
    expect(resolveCss("color-mix(in srgb, var(--foreground) 5%, transparent)", DARK)).toBe("rgba(242, 242, 239, 0.05)");
    expect(resolveCss("color-mix(in srgb, var(--warning) 16%, var(--card))", DARK)).toBe(mix(DARK.warning, DARK.card, 0.16));
    expect(resolveCss("#abc", DARK)).toBe("#abc");
  });
  it("the stored strain bands equal the web's color-mix of strain and card", () => {
    expect(DARK["strain-band-2"]).toBe(mix(DARK.strain, DARK.card, 0.78));
    expect(LIGHT["strain-band-4"]).toBe(mix(LIGHT.strain, LIGHT.card, 0.4));
  });
  it("contrast: black on white is 21, a colour on itself is 1", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 1);
    expect(contrast("#1C1F22", "#1C1F22")).toBe(1);
  });
  it("throws on an unknown token rather than drawing nothing", () => {
    expect(() => resolveCss("var(--nope)", DARK)).toThrow();
  });
});
