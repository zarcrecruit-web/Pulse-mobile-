// The rest timer card on the live workout: pick a rest, watch it count down, add 15 s or skip. When it ends Pulse plays
// its chime (assets/sounds/rest-done.wav, a tone made for Pulse) and buzzes. iOS pauses Pulse in the background, so
// while the app is away a scheduled notification sounds instead, and it is cancelled when Pulse comes back.
import { useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { useTranslation } from "react-i18next";
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { Timer } from "lucide-react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { arcPath } from "@/ui/charts/geometry";
import { CARD_CLASS } from "@/ui/Card";
import { cn } from "@/ui/cn";
import { haptic } from "@/ui/haptics";
import { Press } from "@/ui/Press";
import { Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";
import { askNotificationPermission, cancelRestDone, scheduleRestDone } from "@/background/notify";
import { extendRest, REST_CHOICES, REST_STEP_S, remainingS, remainingShare, restClock, startRest, type Rest } from "@/live/restTimer";
import { CAPS } from "./activityKit";

const CHIME = require("../../../assets/sounds/rest-done.wav");
/** The clock, read in handlers and timers (never while rendering). */
const clock = () => Date.now();

let player: AudioPlayer | null = null;
/** One player for the app; plays over music without stopping it, and in silent mode (a rest alarm is wanted). */
function chime() {
  try {
    if (!player) {
      void setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "mixWithOthers" }).catch(() => {});
      player = createAudioPlayer(CHIME);
    }
    void player.seekTo(0).then(() => player?.play()).catch(() => player?.play());
  } catch {
    // No sound is not worth a failure: the buzz still comes.
  }
}

export function RestTimer() {
  const { t } = useTranslation("workouts");
  const { c } = useTheme();
  const [rest, setRest] = useState<Rest>(null);
  const [now, setNow] = useState(clock);
  const asked = useRef(false);

  // Tick while a rest runs; ring the end once.
  useEffect(() => {
    if (!rest) return;
    const timer = setInterval(() => {
      const at = clock();
      setNow(at);
      if (at >= rest.endsAt) {
        clearInterval(timer);
        setRest(null);
        // Only on time: a rest that ended in the background already had its reminder.
        if (AppState.currentState === "active" && at - rest.endsAt < 2000) {
          chime();
          haptic.success();
        }
      }
    }, 250);
    return () => clearInterval(timer);
  }, [rest]);

  // In the background the reminder sounds instead; back in front, it is no longer needed.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void cancelRestDone();
      else if (rest && clock() < rest.endsAt) void scheduleRestDone({ title: t("rest.doneTitle"), body: t("rest.doneBody"), at: rest.endsAt });
    });
    return () => sub.remove();
  }, [rest, t]);
  useEffect(() => () => { void cancelRestDone(); }, []);

  const begin = (lengthS: number) => {
    haptic.tap();
    const at = clock();
    setNow(at);
    setRest(startRest(lengthS, at));
    // Asked once, at the first rest, so the reminder can sound while the phone is locked; the timer works without it.
    if (!asked.current) {
      asked.current = true;
      void askNotificationPermission();
    }
  };
  const add = () => { haptic.tap(); const at = clock(); setNow(at); setRest((r) => extendRest(r, at)); };
  const skip = () => { haptic.select(); setRest(null); void cancelRestDone(); };

  const left = remainingS(rest, now);
  return (
    <View className={cn(CARD_CLASS, "px-4 pb-4 pt-4")}>
      <View className="mb-3 flex-row items-center">
        <Timer size={18} color={c.foreground} strokeWidth={2} />
        <Text className={cn("ml-2 text-[13px] text-foreground", CAPS)}>{t("rest.title")}</Text>
      </View>
      {rest ? (
        <View className="flex-row items-center">
          <RestRing share={remainingShare(rest, now)} />
          <Text accessibilityRole="timer" accessibilityLabel={t("rest.leftA11y", { seconds: left })} className="ml-4 flex-1 font-numeric text-[32px] font-bold tabular-nums text-foreground">
            {restClock(left)}
          </Text>
          <Press accessibilityRole="button" accessibilityLabel={t("rest.addA11y", { seconds: REST_STEP_S })} onPress={add} className="mr-2 h-11 items-center justify-center rounded-full bg-secondary px-4">
            <Text className="font-numeric text-[14px] font-semibold text-foreground">{t("rest.add", { seconds: REST_STEP_S })}</Text>
          </Press>
          <Press accessibilityRole="button" onPress={skip} className="h-11 items-center justify-center rounded-full bg-secondary px-4">
            <Text className={cn("text-[13px] text-foreground", CAPS)}>{t("rest.skip")}</Text>
          </Press>
        </View>
      ) : (
        <View className="flex-row gap-2">
          {REST_CHOICES.map((s) => (
            <Press key={s} accessibilityRole="button" accessibilityLabel={t("rest.startA11y", { time: restClock(s) })} onPress={() => begin(s)} className="h-11 flex-1 items-center justify-center rounded-full bg-secondary">
              <Text className="font-numeric text-[15px] font-semibold tabular-nums text-foreground">{restClock(s)}</Text>
            </Press>
          ))}
        </View>
      )}
    </View>
  );
}

/** A small ring that empties as the rest runs out. */
function RestRing({ share }: { share: number }) {
  const { c } = useTheme();
  const r = 18;
  return (
    <Svg width={44} height={44}>
      <Circle cx={22} cy={22} r={r} stroke={c["dial-track"]} strokeWidth={4} fill="none" />
      {share > 0 && <Path d={arcPath(22, 22, r, 0, share * 359.9)} stroke={c.strain} strokeWidth={4} strokeLinecap="round" fill="none" />}
    </Svg>
  );
}
