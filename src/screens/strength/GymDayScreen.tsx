// A gym day (/strength/day/[day]): Gym Coach's session as logged, every exercise's sets, its top set and estimated 1RM,
// the muscles worked, and the Helio strength workout of the same day when there is one.
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useLocalSearchParams } from "expo-router";
import { Dumbbell } from "lucide-react-native";
import { clock, dayLabel, formatValue } from "@/lib/format";
import { isIsoDate } from "@/gym/payload";
import { activityHref } from "@/lib/url";
import { getGymDay, type GymDayVM, type GymExerciseVM } from "@/queries/strength";
import { Card } from "@/ui/Card";
import { cn } from "@/ui/cn";
import { LABEL, StatusChip } from "@/ui/metrics/primitives";
import { DetailShell } from "@/ui/shells/DetailShell";
import { EmptyState } from "@/ui/shells/EmptyState";
import { SectionShell } from "@/ui/shells/SectionShell";
import { Text } from "@/ui/Text";
import { ScreenError } from "../recovery/shared";
import { useScreen } from "../useScreen";
import { exerciseHref } from "./links";
import { ListRow, setsCount, setText, StrengthSkeleton } from "./parts";

type Page = { vm: GymDayVM | null; today: string; timeZone: string };

export function GymDayScreen() {
  const { t } = useTranslation("strength");
  const { day: raw } = useLocalSearchParams<{ day: string }>();
  const day = typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
  const { data, error, reload } = useScreen(async (ctx): Promise<Page> => ({ vm: day ? await getGymDay(day, ctx) : null, today: ctx.today, timeZone: ctx.timeZone }), ["strength-day", day ?? ""]);
  if (!data) return error ? <ScreenError title={t("day.title")} retry={reload} /> : <StrengthSkeleton title={t("day.title")} />;
  const { vm, today, timeZone } = data;
  if (!vm) return <DetailShell title={t("day.title")} subtitle={day ? dayLabel(day, today) : undefined} primary={<EmptyState icon={Dumbbell} body={t("day.empty")} />} />;
  const tonnes = (vm.volumeKg / 1000).toFixed(1);
  // Only a real date reaches the date formatter (it throws on anything else).
  const makeUp = vm.makeUpOf && isIsoDate(vm.makeUpOf) ? vm.makeUpOf : null;
  return (
    <DetailShell
      title={vm.title}
      subtitle={dayLabel(vm.day, today)}
      align="start"
      hero={
        <View className="w-full gap-3">
          <View className="flex-row flex-wrap items-end gap-x-10 gap-y-3">
            <HeroStat label={t("day.volume")} value={t("day.tonnes", { tonnes })} />
            <HeroStat label={t("day.exercisesStat")} value={String(vm.exercises.length)} />
          </View>
          {(!!makeUp || vm.plan === "rest") && (
            <Text className="text-[13px] leading-[18px] text-muted-foreground">{makeUp ? t("day.makeUp", { day: dayLabel(makeUp, today) }) : t("day.planRest")}</Text>
          )}
        </View>
      }
      primary={
        <SectionShell variant="section" title={t("day.exercises")}>
          <View className="gap-3">
            {vm.exercises.map((e) => <ExerciseCard key={e.key} e={e} />)}
          </View>
        </SectionShell>
      }
      secondary={[
        vm.workout && (
          <SectionShell key="workout" variant="section" title={t("day.workout")}>
            <Card className="px-4 py-1">
              <ListRow
                first
                label={t("day.strain", { value: formatValue("pct", vm.workout.strain.value) })}
                caption={t("day.workoutLine", { start: clock(vm.workout.startTs * 1000, timeZone), end: clock(vm.workout.endTs * 1000, timeZone) })}
                href={activityHref(vm.workout.id)}
              />
            </Card>
          </SectionShell>
        ),
        vm.muscles.length > 0 && (
          <SectionShell key="muscles" variant="section" title={t("day.muscles")}>
            <Card className="px-4 py-1">
              {vm.muscles.map((m, i) => (
                <ListRow key={m.muscle} first={i === 0} label={t(`muscle.${m.muscle}`)} aside={t("load.sets", { count: setsCount(m.sets) })} />
              ))}
            </Card>
          </SectionShell>
        ),
      ].filter((x) => !!x)}
    />
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text className="font-numeric text-[34px] font-bold leading-none tabular-nums">{value}</Text>
      <Text className={cn(LABEL, "mt-2 text-foreground-secondary")}>{label}</Text>
    </View>
  );
}

function ExerciseCard({ e }: { e: GymExerciseVM }) {
  const { t } = useTranslation("strength");
  const top = setText(e.topSet[0], e.topSet[1]);
  return (
    <Card className="px-4 py-1">
      <ListRow
        first
        label={e.name}
        caption={e.e1rm !== null ? t("day.topSetE1rm", { set: top, kg: formatValue("int", e.e1rm) }) : t("day.topSet", { set: top })}
        aside={e.newBest ? <StatusChip tone="optimal">{t("day.newBest")}</StatusChip> : undefined}
        href={exerciseHref(e.key)}
      />
      <View className="flex-row flex-wrap gap-2 border-t border-border py-3">
        {e.sets.map((s, i) => (
          <View key={i} className="rounded-md bg-secondary px-2 py-1">
            <Text className="font-numeric text-[13px] font-semibold tabular-nums">{setText(s.kg, s.reps)}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
