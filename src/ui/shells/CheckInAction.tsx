import { i18n } from "@/i18n/config";
import { View } from "react-native";
import { useGlobalSearchParams } from "expo-router";
import { dayLabel } from "@/lib/format";
import { parseDay } from "@/lib/url";
import { Glass } from "../Glass";
import { haptic } from "../haptics";
import { Mark } from "../brand";
import { FAB_SIZE, TAB_ROOTS, useTabBarBottom } from "./layout";
import { useShellCalendar } from "./ShellStatus";
import { push } from "../navigate";
import { Press } from "../Press";
import { GLASS_RADIUS } from "../radius";
import { useHasCoachKey } from "@/coach/session";

/** Pulse's mark in `on-accent`, on the orange action. */
function Monogram() {
  return (
    <View accessibilityElementsHidden className="size-[30px] items-center justify-center">
      <Mark size={18} color="mono" tone="on-accent" />
    </View>
  );
}

/**
 * The round action (spec §4.2.1): a solid orange disc with Pulse's mark. With the Coach set up it opens the Coach, as the
 * reference app's button does. Otherwise it is "Check in": it opens the check-in sheet, the route
 * app/checkin.tsx, over the screen you are on, for the day that screen shows: `/checkin?d=` carries the screen's
 * `d` as the web keeps `?d=` beside `?checkin=1`. (The tab bar sits in the tabs layout, so the day is the focused route's:
 * the global params, not the layout's own.)
 */
export function CheckInAction({ onPress }: { onPress?: () => void }) {
  const { today } = useShellCalendar();
  const { d: raw } = useGlobalSearchParams<{ d?: string }>();
  const { d } = parseDay(raw, today);
  const coach = useHasCoachKey();
  const label = coach ? i18n.t("coach:title") : i18n.t("ui:checkIn.forDay", { day: dayLabel(d, today) });
  return (
    <Press
      activeScale={0.96}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptic.tap();
        (onPress ?? (() => push(coach ? "/coach" : `/checkin?d=${d}`)))();
      }}
    >
      <Glass radius={GLASS_RADIUS} action style={{ width: FAB_SIZE, height: FAB_SIZE, alignItems: "center", justifyContent: "center" }}>
        <Monogram />
      </Glass>
    </Press>
  );
}

/**
 * Floats alone on detail screens (spec §4.2). Not on the tab roots (the tab bar carries it there), Settings, the coach
 * or the dev kit (except its detail demo, which shows how a detail screen looks).
 */
export function showsCheckIn(pathname: string) {
  return !(TAB_ROOTS.includes(pathname) || pathname.startsWith("/settings") || pathname.startsWith("/coach") || (pathname.startsWith("/dev") && !pathname.startsWith("/dev/kit/detail")));
}

/** The action floating alone at the foot of a detail screen, where the tab bar would sit. Rendered by <ScreenScroll>. */
export function FloatingCheckIn() {
  const bottom = useTabBarBottom();
  return (
    <View pointerEvents="box-none" className="absolute right-3" style={{ bottom }}>
      <CheckInAction />
    </View>
  );
}
