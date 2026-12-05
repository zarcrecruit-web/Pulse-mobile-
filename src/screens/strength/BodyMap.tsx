// The body, front and back, each muscle filled by its freshness (Muscle Load). Outlines from MuscleMap (MIT), drawn as
// Gym Coach draws them (./bodyMap.ts). Without a level (no sets to judge from) every muscle is muted, never "fresh".
import { memo, useMemo } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import Svg, { Path } from "react-native-svg";
import { DATA_COLORS } from "@/lib/bands";
import type { Muscle } from "@/core/strength/muscles";
import type { Sex } from "@/data/types";
import { useTheme } from "@/ui/theme";
import { bodySide, fillFor, type Level, type Side } from "./bodyMap";

export type BodyMapProps = { sex: Sex; levels: Partial<Record<Muscle, Level>> };

export const BodyMap = memo(function BodyMap({ sex, levels }: BodyMapProps) {
  return (
    <View className="w-full flex-row items-end justify-center gap-4">
      <BodySide sex={sex} side="front" levels={levels} />
      <BodySide sex={sex} side="back" levels={levels} />
    </View>
  );
});

function BodySide({ sex, side, levels }: BodyMapProps & { side: Side }) {
  const { t } = useTranslation("strength");
  const { c, css } = useTheme();
  const { vb, parts } = useMemo(() => bodySide(sex, side), [sex, side]);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t(side === "front" ? "load.front" : "load.back")} className="max-w-40 flex-1" style={{ aspectRatio: vb[2] / vb[3] }}>
      <Svg width="100%" height="100%" viewBox={vb.join(" ")}>
        {parts.flatMap((p) => {
          const fill = p.muscle ? css(DATA_COLORS[fillFor(levels[p.muscle] ?? null)].css) : p.kind === "hair" ? c["dial-target"] : c["dial-track"];
          return p.d.map((d, i) => <Path key={`${p.id}-${i}`} d={d} fill={fill} stroke={c.card} strokeWidth={2} />);
        })}
      </Svg>
    </View>
  );
}
