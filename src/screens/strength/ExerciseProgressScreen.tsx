// One exercise's history (/strength/exercise/[key]): the best estimated 1RM, a column per session (the session's best
// 1RM, or its volume for a bodyweight exercise), then every session newest first.
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useLocalSearchParams } from "expo-router";
import { Dumbbell } from "lucide-react-native";
import { DAY, dayLabel, formatDay, formatValue } from "@/lib/format";
import { getExerciseProgress, type ExerciseProgressVM } from "@/queries/strength";
import { Card } from "@/ui/Card";
import { ColumnChart } from "@/ui/charts/ColumnChart";
import { cn } from "@/ui/cn";
import { LABEL, StatusChip } from "@/ui/metrics/primitives";
import { DetailShell } from "@/ui/shells/DetailShell";
import { EmptyState } from "@/ui/shells/EmptyState";
import { SectionShell } from "@/ui/shells/SectionShell";
import { Text } from "@/ui/Text";
import { ScreenError } from "../recovery/shared";
import { useScreen } from "../useScreen";
import { gymDayHref } from "./links";
import { ListRow, setText, StrengthSkeleton } from "./parts";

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
  const columns = recent.map((h) => ({ label: formatDay(h.day, DAY.monthDay), value: weighted ? h.bestE1rm : h.volume, highlight: h.newBest }));
  return (
    <DetailShell
      title={vm.name}
      align="start"
      hero={
        <View className="w-full">
          {weighted ? (
            <>
              <Text className="font-numeric text-[34px] font-bold leading-none tabular-nums">{t("exercise.kg", { kg: formatValue("int", vm.bestE1rm) })}</Text>
              <Text className={cn(LABEL, "mt-2 text-foreground-secondary")}>{t("exercise.best")}</Text>
            </>
          ) : (
            <Text className="text-[15px] leading-[22px] text-foreground-secondary">{t("exercise.noBest")}</Text>
          )}
        </View>
      }
      primary={
        recent.length >= 2 ? (
          <SectionShell variant="card" title={weighted ? t("exercise.chartE1rm") : t("exercise.chartVolume")} info={false}>
            <ColumnChart summary={weighted ? t("exercise.chartE1rm") : t("exercise.chartVolume")} data={columns} format="int" unit={t("progress.volumeUnit")} tickEvery={Math.max(1, Math.ceil(recent.length / 4))} />
          </SectionShell>
        ) : null
      }
      secondary={[
        <SectionShell key="history" variant="section" title={t("exercise.history")}>
          <Card className="px-4 py-1">
            {[...vm.history].reverse().map((h, i) => (
              <ListRow
                key={h.day}
                first={i === 0}
                label={dayLabel(h.day, today)}
                caption={h.bestE1rm !== null ? t("day.topSetE1rm", { set: setText(h.topSet[0], h.topSet[1]), kg: formatValue("int", h.bestE1rm) }) : t("day.topSet", { set: setText(h.topSet[0], h.topSet[1]) })}
                aside={h.newBest ? <StatusChip tone="optimal">{t("day.newBest")}</StatusChip> : t("exercise.volume", { kg: formatValue("grouped", h.volume) })}
                href={gymDayHref(h.day)}
              />
            ))}
          </Card>
        </SectionShell>,
      ]}
    />
  );
}
