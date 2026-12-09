// The one locale every Intl formatter uses (src/lib/format.ts, src/queries/_lib.ts). It follows the app language plus the
// phone's region when the two agree (`de-AT`, `pt-BR`), set by src/state/app.ts on boot and on a language switch.
let locale = "en-US";
const listeners = new Set<() => void>();

export const getLocale = () => locale;

export function setLocale(tag: string): void {
  if (tag === locale) return;
  locale = tag;
  listeners.forEach((f) => f());
}

/** Formatters that cache an Intl instance call this to drop it when the locale changes. */
export const onLocaleChange = (f: () => void) => void listeners.add(f);

let decimal: string | null = null;
listeners.add(() => (decimal = null));
/**
 * The locale's decimal mark ("." in English, "," in German and Russian): the character between the digits of 1.1 as the
 * locale formats it. Not NumberFormat#formatToParts, which Hermes on iOS lacks ("undefined is not a function").
 */
export const decimalMark = () => (decimal ??= markOf(new Intl.NumberFormat(locale, { minimumFractionDigits: 1, useGrouping: false }).format(1.1)));

/** "1,1" → ","; "1.1" → "."; anything without a single mark between digits → ".". */
export const markOf = (formatted: string) => /^\D*\d+(\D+)\d+\D*$/.exec(formatted)?.[1] ?? ".";

/** `v.toFixed(d)` with the locale's decimal mark: "5,8" in German and Russian. For numbers shown to the person. */
export const localeFixed = (v: number, d: number) => v.toFixed(d).replace(".", decimalMark());
