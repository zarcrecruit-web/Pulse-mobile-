// One exercise's history (/strength/exercise/[key]): the best estimated 1RM, a column per session (the session's best
// 1RM, or its volume for a bodyweight exercise), then every session newest first.
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useLocalSearchParams } from "expo-router";
import { Dumbbell } from "lucide-react-native";
import { Circle } from "@shopify/react-native-skia";
import { dayLabel, formatValue } from "@/lib/format";
import { getExerciseProgress, type ExerciseProgressVM } from "@/queries/strength";
import { Card } from "@/ui/Card";
import { ChartFigure, PlotCanvas } from "@/ui/charts/ChartFrame";
import { linePath, linearScale } from "@/ui/charts/geometry";
import { StrokePath } from "@/ui/charts/paint";
import { Path } from "@/ui/charts/path";
import { cn } from "@/ui/cn";
import { LABEL, StatusChip } from "@/ui/metrics/primitives";
import { DetailShell } from "@/ui/shells/DetailShell";
import { EmptyState } from "@/ui/shells/EmptyState";
import { Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";
import { ScreenError } from "../recovery/shared";
import { useScreen } from "../useScreen";
import { gymDayHref } from "./links";
import { ListCard, ListRow, RowAside, setText, StrengthSkeleton } from "./parts";

/** Sessions in the chart: the latest this many. */
const CHART_SESSIONS = 24;

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

type Page = { vm: ExerciseProgressVM | null; today: string };

export function ExerciseProgressScreen() {
  const { t } = useTranslation("strength");
  const { key: raw } = useLocalSearchParams<{ key: string }>();
  const key = decode(typeof raw === "string" ? raw : "");
  const { data, error, reload } = useScreen(async (ctx): Promise<Page> => ({ vm: key ? await getExerciseProgress(key, ctx) : null, today: ctx.today }), ["strength-exercise", key]);
  if (!data) return error ? <ScreenError title={t("exercise.title")} retry={reload} /> : <StrengthSkeleton title={t("exercise.title")} />;
  const { vm, today } = data;
  if (!vm) return <DetailShell title={t("exercise.title")} primary={<EmptyState icon={Dumbbell} body={t("exercise.empty")} />} />;
  const weighted = vm.bestE1rm !== null;
  const recent = vm.history.slice(-CHART_SESSIONS);
  const values = recent.map((h) => (weighted ? h.bestE1rm : h.volume));
  const chartTitle = weighted ? t("exercise.chartE1rm") : t("exercise.chartVolume");
  return (
    <DetailShell
      title={vm.name}
      align="start"
      primary={
        <View className="gap-3.5">
          <Card className="gap-3 px-[18px] py-4">
            {weighted ? (
              <View>
                <Text className={cn(LABEL, "text-foreground-secondary")}>{t("exercise.best")}</Text>
                <Text className="mt-1 font-numeric text-[34px] font-bold leading-10 tabular-nums">{t("exercise.kg", { kg: formatValue("decimal1", vm.bestE1rm) })}</Text>
              </View>
            ) : (
              <Text className="text-[15px] leading-[22px] text-foreground-secondary">{t("exercise.noBest")}</Text>
            )}
            {recent.length >= 2 && <SessionLine summary={chartTitle} values={values} />}
          </Card>
          <ListCard title={t("exercise.history")}>
            {[...vm.history].reverse().map((h) => (
              <ListRow
                key={h.day}
                label={dayLabel(h.day, today)}
                badge={h.newBest ? <StatusChip tone="accent" solid>{t("day.newBest")}</StatusChip> : undefined}
                caption={t("day.topSet", { set: setText(h.topSet[0], h.topSet[1]) })}
                aside={h.bestE1rm !== null ? <RowAside numeric top={formatValue("decimal1", h.bestE1rm)} /> : t("exercise.volume", { kg: formatValue("grouped", h.volume) })}
                href={gymDayHref(h.day)}
              />
            ))}
          </ListCard>
        </View>
      }
    />
  );
}

const LINE_H = 130;
const PAD = 8;

/** One point per session, oldest first, evenly spaced: the line in `accent-orange`, the latest point a dot. No data point is invented: a null value leaves a gap. */
function SessionLine({ summary, values }: { summary: string; values: (number | null)[] }) {
  const { c } = useTheme();
  return (
    <ChartFigure summary={summary} height={LINE_H}>
      {({ width, height }) => {
        const real = values.filter((v): v is number => v !== null);
        if (!real.length) return null;
        const [lo, hi] = [Math.min(...real), Math.max(...real)];
        const x = linearScale([0, Math.max(1, values.length - 1)], [PAD, width - PAD]);
        const y = linearScale([lo, hi === lo ? lo + 1 : hi], [height - PAD - 10, PAD]);
        const pts = values.map((v, i) => ({ x: x(i), y: v === null ? null : y(v) }));
        const last = pts[pts.length - 1];
        return (
          <PlotCanvas width={width} height={height}>
            <Path path={`M${PAD},${height - PAD}L${width - PAD},${height - PAD}`} style="stroke" strokeWidth={1} color={c["chart-grid"]} />
            <StrokePath path={linePath(pts)} width={2.5} paint={{ color: c["accent-orange"] }} />
            {last.y !== null && <Circle cx={last.x} cy={last.y} r={4.5} color={c["accent-orange"]} />}
          </PlotCanvas>
        );
      }}
    </ChartFigure>
  );
}
