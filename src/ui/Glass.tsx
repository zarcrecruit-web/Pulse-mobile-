import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";
import { useTheme } from "./theme";

/**
 * The solid chrome material (spec §2.6 v3), for the tab bar and the round action: a flat `card` fill and a 1 px `border`
 * (the action: `accent-orange`). No blur, no gradient, no shadow. The name stays for its callers.
 */
export function Glass({ radius, action, children, style, ...props }: ViewProps & { radius: number; /** The orange fill of the round action. */ action?: boolean; children?: ReactNode }) {
  const { c } = useTheme();
  const fill = action ? c["accent-orange"] : c.card;
  return (
    <View style={[{ borderRadius: radius, backgroundColor: fill, borderWidth: 1, borderColor: action ? c["accent-orange"] : c.border }, style]} {...props}>
      {children}
    </View>
  );
}
