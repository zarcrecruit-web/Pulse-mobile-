// Strength progress (/strength/progress): weekly volume over 12 weeks and every exercise of the last year, most recently
// trained first, each opening its own history.
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Dumbbell } from "lucide-react-native";
import { DAY, dayLabel, formatDay, formatValue } from "@/lib/format";
import { getStrengthProgress, type StrengthProgressVM } from "@/queries/strength";
import { ColumnChart } from "@/ui/charts/ColumnChart";
import { DetailShell } from "@/ui/shells/DetailShell";
import { EmptyState } from "@/ui/shells/EmptyState";
import { SectionShell } from "@/ui/shells/SectionShell";
import { Text } from "@/ui/Text";
import { ScreenError } from "../recovery/shared";
import { useScreen } from "../useScreen";
import { exerciseHref } from "./links";
import { ListCard, ListRow, RowAside, StrengthSkeleton } from "./parts";

type Page = { vm: StrengthProgressVM; today: string };

export function StrengthProgressScreen() {
  const { t } = useTranslation("strength");
  const { data, error, reload } = useScreen(async (ctx): Promise<Page> => ({ vm: await getStrengthProgress(ctx), today: ctx.today }), ["strength-progress"]);
  if (!data) return error ? <ScreenError title={t("progress.title")} retry={reload} /> : <StrengthSkeleton title={t("progress.title")} />;
  const { vm, today } = data;
  if (!vm.hasData) return <DetailShell title={t("progress.title")} primary={<EmptyState icon={Dumbbell} body={t("progress.empty")} />} />;
  const columns = vm.weeks.map((w, i) => ({ label: formatDay(w.weekStart, DAY.monthDay), value: w.volumeKg, highlight: i === vm.weeks.length - 1 }));
  const thisWeek = vm.weeks[vm.weeks.length - 1];
  return (
    <DetailShell
      title={t("progress.title")}
      primary={
        <View className="gap-3.5">
          <SectionShell
            variant="card"
            title={t("progress.volume")}
            info={false}
            aside={
              !!thisWeek && (
                <Text className="text-[13px] font-medium leading-5 text-foreground-secondary">
                  <Text className="font-numeric text-[22px] font-bold leading-7 text-foreground">{t("progress.tonnes", { tonnes: (thisWeek.volumeKg / 1000).toFixed(1) })}</Text>
                  {" "}
                  {t("progress.thisWeek")}
                </Text>
              )
            }
          >
            <ColumnChart summary={t("progress.volumeSummary")} data={columns} format="grouped" unit={t("progress.volumeUnit")} tickEvery={3} />
          </SectionShell>
          <ListCard title={t("progress.exercises")}>
            {vm.exercises.map((e, i) => (
              <ListRow
                key={e.key}
               
                label={e.name}
                caption={t("progress.caption", { day: dayLabel(e.lastDay, today), count: e.sessions })}
                aside={<RowAside numeric top={e.bestE1rm !== null ? t("exercise.kg", { kg: formatValue("decimal1", e.bestE1rm) }) : "—"} />}
                href={exerciseHref(e.key)}
              />
            ))}
          </ListCard>
        </View>
      }
    />
  );
}
