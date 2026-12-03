// The copy as the iOS build says it: Pulse reads Apple Health there, and the band's app is Zepp, so every "Health
// Connect" reads "Apple Health" and every "Google Health" reads "Zepp". A deep copy; interpolation tokens are untouched.
const SWAPS: [RegExp, string][] = [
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
