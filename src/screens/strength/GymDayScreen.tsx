// A gym day (/strength/day/[day]): Gym Coach's session as logged, every exercise's sets, its top set and estimated 1RM,
// the muscles worked, and the Helio strength workout of the same day when there is one.
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { useLocalSearchParams } from "expo-router";
import { Dumbbell } from "lucide-react-native";
import { clock, dayLabel, formatValue } from "@/lib/format";
import { isIsoDate } from "@/gym/payload";
import { reasonCopy } from "@/lib/reasons";
import { activityHref } from "@/lib/url";
import { getGymDay, type GymDayVM, type GymExerciseVM } from "@/queries/strength";
import { Card } from "@/ui/Card";
import { StatusChip } from "@/ui/metrics/primitives";
import { DetailShell } from "@/ui/shells/DetailShell";
import { EmptyState } from "@/ui/shells/EmptyState";
import { Text } from "@/ui/Text";
import { ScreenError } from "../recovery/shared";
import { useScreen } from "../useScreen";
import { exerciseHref } from "./links";
import { ListCard, ListRow, RowAside, setsCount, setText, StatTile, StrengthSkeleton } from "./parts";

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
  const sets = vm.exercises.reduce((n, e) => n + e.sets.length, 0);
  // Only a real date reaches the date formatter (it throws on anything else).
  const makeUp = vm.makeUpOf && isIsoDate(vm.makeUpOf) ? vm.makeUpOf : null;
  // Strain is the joined Helio workout's own; without one, or without a value, the tile says why.
  const strain = vm.workout?.strain;
  const strainValue = strain?.value != null ? formatValue("pct", strain.value) : "—";
  const strainLabel = !strain ? t("day.noWorkout") : strain.value === null ? reasonCopy(strain.reason, strain.nightsLeft).short : t("day.strainStat");
  return (
    <DetailShell
      title={vm.title}
      subtitle={dayLabel(vm.day, today)}
      align="start"
      primary={
        <View className="gap-3.5">
          <Card className="gap-3 px-[18px] py-4">
            <View className="flex-row gap-[18px]">
              <StatTile label={t("day.volume")} value={t("day.tonnes", { tonnes })} />
              <StatTile label={t("day.setsStat")} value={String(sets)} />
            </View>
            <View className="flex-row gap-[18px]">
              <StatTile label={t("day.exercisesStat")} value={String(vm.exercises.length)} />
              <StatTile label={strainLabel} value={strainValue} />
            </View>
            {!!vm.workout && <Text className="text-[13px] leading-[18px] text-foreground-secondary">{t("day.joined")}</Text>}
            {(!!makeUp || vm.plan === "rest") && (
              <Text className="text-[13px] leading-[18px] text-muted-foreground">{makeUp ? t("day.makeUp", { day: dayLabel(makeUp, today) }) : t("day.planRest")}</Text>
            )}
          </Card>
          <ListCard title={t("day.exercises")}>
            {vm.exercises.map((e) => <ExerciseRow key={e.key} e={e} />)}
          </ListCard>
          {vm.workout && (
            <ListCard title={t("day.workout")}>
              <ListRow
                label={t("day.strain", { value: formatValue("pct", vm.workout.strain.value) })}
                caption={t("day.workoutLine", { start: clock(vm.workout.startTs * 1000, timeZone), end: clock(vm.workout.endTs * 1000, timeZone) })}
                href={activityHref(vm.workout.id)}
              />
            </ListCard>
          )}
          {vm.muscles.length > 0 && (
            <ListCard title={t("day.muscles")}>
              {vm.muscles.map((m, i) => (
                <ListRow key={m.muscle} label={t(`muscle.${m.muscle}`)} aside={t("load.sets", { count: setsCount(m.sets) })} />
              ))}
            </ListCard>
          )}
        </View>
      }
    />
  );
}

function ExerciseRow({ e }: { e: GymExerciseVM }) {
  const { t } = useTranslation("strength");
  const top = setText(e.topSet[0], e.topSet[1]);
  return (
    <View>
      <ListRow
        label={e.name}
        badge={e.newBest ? <StatusChip tone="accent" solid>{t("day.newBest")}</StatusChip> : undefined}
        caption={t("day.setsTop", { count: e.sets.length, set: top })}
        aside={<RowAside numeric top={e.e1rm !== null ? formatValue("decimal1", e.e1rm) : "—"} bottom={t("day.e1rmCaption")} />}
        href={exerciseHref(e.key)}
      />
      <View className="flex-row flex-wrap gap-2 pb-3">
        {e.sets.map((s, i) => (
          <View key={i} className="rounded-md bg-secondary px-2 py-1">
            <Text className="font-numeric text-[13px] font-semibold tabular-nums">{setText(s.kg, s.reps)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
