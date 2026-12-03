// The copy as the iOS build says it: Pulse reads Apple Health there, and the band's app is Zepp, so every "Health
// Connect" reads "Apple Health", every "Google Health" reads "Zepp", "your Fitbit" (the device) reads "your band" and
// Fitbit as the source reads Zepp. "Fitbit Air" stays: its screens are Android-only (platformFeatures.ts). Apple Health
// does carry blood oxygen, so the two claims that it isn't shared go first. A deep copy; interpolation tokens are untouched.
const SWAPS: [RegExp, string][] = [
  [/ \(Google Health doesn’t share blood oxygen with Health Connect\)/g, ""],
  [/Blood oxygen is not used: Fitbit does not share it with Health Connect\./g, "Blood oxygen is not used."],
  [/([Yy]our) Fitbit(?! Air| data| app)/g, "$1 band"],
  [/Fitbit(?! Air)/g, "Zepp"],
  [/Health Connect/g, "Apple Health"],
  [/Google Health/g, "Zepp"],
];

export function forIos<T>(resources: T): T {
  const walk = (x: unknown): unknown => {
    if (typeof x === "string") return SWAPS.reduce((s, [from, to]) => s.replace(from, to), x);
    if (Array.isArray(x)) return x.map(walk);
    if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, walk(v)]));
    return x;
  };
  return walk(resources) as T;
}
