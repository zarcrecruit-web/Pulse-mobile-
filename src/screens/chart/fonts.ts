// Space Grotesk (numerals) and Inter (words) as Skia fonts for the chart explorer, whose axes and readout are drawn on the
// UI thread inside the canvas (our other charts lay RN <Text> over theirs; a chart that pans every frame can't). From
// halo src/ui/components/ChartFrame.tsx's typeface loader: the same TTFs expo-font registers, read once.
import { useEffect, useSyncExternalStore } from "react";
import { loadData, Skia, type SkFont, type SkTypeface } from "@shopify/react-native-skia";
import { SpaceGrotesk_500Medium } from "@expo-google-fonts/space-grotesk/500Medium";
import { SpaceGrotesk_600SemiBold } from "@expo-google-fonts/space-grotesk/600SemiBold";
import { SpaceGrotesk_700Bold } from "@expo-google-fonts/space-grotesk/700Bold";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";

export type FaceWeight = 500 | 600 | 700;
export type ChartFonts = { num: (weight: FaceWeight, size: number) => SkFont; sans: (weight: FaceWeight, size: number) => SkFont };

const SOURCES = { n500: SpaceGrotesk_500Medium, n600: SpaceGrotesk_600SemiBold, n700: SpaceGrotesk_700Bold, s500: Inter_500Medium, s600: Inter_600SemiBold, s700: Inter_700Bold } as const;
type FaceKey = keyof typeof SOURCES;
const KEYS = Object.keys(SOURCES) as FaceKey[];

let faces: Record<FaceKey, SkTypeface> | null = null;
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();

function loadFaces(): Promise<void> {
  if (faces) return Promise.resolve();
  if (!pending)
    pending = Promise.all(KEYS.map((k) => loadData<SkTypeface>(SOURCES[k], (d) => Skia.Typeface.MakeFreeTypeFaceFromData(d))))
      .then((list) => {
        if (list.some((t) => !t)) throw new Error("A chart typeface did not load");
        faces = Object.fromEntries(KEYS.map((k, i) => [k, list[i]])) as Record<FaceKey, SkTypeface>;
        listeners.forEach((l) => l());
      })
      .catch(() => {
        // A failed read retries on the next mount.
        pending = null;
      });
  return pending;
}

const cache = new Map<string, SkFont>();
function fontOf(face: FaceKey, size: number): SkFont {
  const key = `${face}:${size}`;
  let f = cache.get(key);
  if (!f) {
    f = Skia.Font(faces![face], size);
    cache.set(key, f);
  }
  return f;
}
const FONTS: ChartFonts = { num: (w, s) => fontOf(`n${w}`, s), sans: (w, s) => fontOf(`s${w}`, s) };
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const ready = () => faces !== null;

/** The chart fonts, or null until the typefaces have loaded. */
export function useChartFonts(): ChartFonts | null {
  const ok = useSyncExternalStore(subscribe, ready, ready);
  useEffect(() => {
    if (!ok) void loadFaces();
  }, [ok]);
  return ok ? FONTS : null;
}

/** Width of `text` set in `font`. */
export const measure = (font: SkFont, text: string) => (text ? font.getTextWidth(text) : 0);
