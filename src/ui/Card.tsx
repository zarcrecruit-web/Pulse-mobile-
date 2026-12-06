import { createContext, useContext } from "react";
import { View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { cn } from "./cn";
import { boxShadow, ring as ringLayer, useShadow } from "./shadow";
import type { Palette, Scheme } from "./palette";
import { useTheme } from "./theme";
import { RADIUS } from "./radius";

/**
 * The solid card material (spec §2.6 v3): 16 px corners, a flat `card` fill and a 1 px `card-ring` hairline: no gradient,
 * no lit edge, no shadow. `overflow-hidden` clips children to the corners.
 */
export const CARD_CLASS = "overflow-hidden rounded-2xl bg-card";

/** A row set into a card, a legend or a note (the web's rounded-lg bg-inset px-3). Add the vertical padding. */
export const INSET_ROW = "rounded-lg bg-inset px-3";

/** The flat step down from a card for a row inside one (no card in a card): rounded-lg bg-secondary. */
export const SECONDARY_ROW = "rounded-lg bg-secondary";

/** The 48 px secondary button at a card's foot ("+ Add activity", "Behaviour insights"): the web's CARD_BUTTON. */
export const CARD_BUTTON = "h-12 w-full flex-row items-center justify-center gap-2 rounded-xl bg-secondary";

/** Kept so existing cards still render it first: the Graphite card has no gradient fill, so it draws nothing (the hairline is the card's own). */
export function CardFill(_props: { ring?: string }) {
  return null;
}

/** The card's hairline (`card-ring`) and an optional inset `ring`, drawn again over a child that covers the card's own. */
export function CardEdge({ ring }: { ring?: string }) {
  const { c } = useTheme();
  const shadow = useShadow();
  return <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: RADIUS["2xl"], boxShadow: shadow(ringLayer(c["card-ring"]), ring && ringLayer(ring)) }} />;
}

/** True inside a <Card>: a row in a card steps down to a flat secondary row (the web's `in-data-[slot=card]:`), no card in a card. */
const InCard = createContext(false);
export const useInCard = () => useContext(InCard);

/** A card's shadow: its `card-ring` hairline only, then any `extra` layers (a ring). No lift, no edge. */
export const cardShadow = (scheme: Scheme, c: Pick<Palette, "card-ring">, ...extra: (string | false | undefined)[]) => boxShadow(scheme, ringLayer(c["card-ring"]), ...extra);

export function useCardStyle(...extra: (string | false | undefined)[]): ViewStyle & { boxShadow: string } {
  const { c, scheme } = useTheme();
  return { boxShadow: cardShadow(scheme, c, ...extra) };
}

/** `ring`: a 1 px ring colour (the web's `ring-1 ring-*`: an alert's red, a selected card's white) drawn inside the edge. */
export function Card({ className, style, ring, children, ...props }: ViewProps & { style?: StyleProp<ViewStyle>; ring?: string }) {
  const shadow = useCardStyle(ring && ringLayer(ring));
  return (
    <InCard.Provider value>
      <View className={cn(CARD_CLASS, "py-4", className)} style={[shadow, style]} {...props}>
        <CardFill ring={ring} />
        {children}
      </View>
    </InCard.Provider>
  );
}
