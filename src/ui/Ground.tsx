import { createContext, useContext } from "react";
import { StyleSheet, View } from "react-native";
import type { Palette } from "./palette";
import { useTheme } from "./theme";

/** True on a screen with the flat Healthspan ground, so the header painted over it matches (ScreenScroll provides it). */
export const HealthspanGround = createContext(false);

/**
 * The page ground (spec §2.1, §2.6 v3): one flat colour, `background` (or `ground-healthspan` on the Healthspan screen),
 * drawn behind a screen's content. `healthspan` defaults to the screen's (HealthspanGround).
 */
export function Ground({ healthspan }: { healthspan?: boolean }) {
  const { c } = useTheme();
  const screen = useContext(HealthspanGround);
  return <View style={[StyleSheet.absoluteFill, { backgroundColor: (healthspan ?? screen) ? c["ground-healthspan"] : c.background }]} pointerEvents="none" />;
}

/** The ground's colour: flat, so the same at every `y` (`flat`: the Healthspan ground). What a header's 24 px fade fades from. */
export function groundColorAt(c: Palette, _y: number, flat?: boolean): string {
  return flat ? c["ground-healthspan"] : c.background;
}
