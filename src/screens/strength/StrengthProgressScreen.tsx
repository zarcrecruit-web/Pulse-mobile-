// Strength progress (/strength/progress): weekly volume over 12 weeks and every exercise of the last year, most recently
// trained first, each opening its own history.
import { useTranslation } from "react-i18next";
import { Dumbbell } from "lucide-react-native";
import { DAY, dayLabel, formatDay, formatValue } from "@/lib/format";
import { getStrengthProgress, type StrengthProgressVM } from "@/queries/strength";
import { Card } from "@/ui/Card";
import { ColumnChart } from "@/ui/charts/ColumnChart";
import { DetailShell } from "@/ui/shells/DetailShell";
import { EmptyState } from "@/ui/shells/EmptyState";
import { SectionShell } from "@/ui/shells/SectionShell";
import { ScreenError } from "../recovery/shared";
import { useScreen } from "../useScreen";
import { exerciseHref } from "./links";
import { ListRow, StrengthSkeleton } from "./parts";

type Page = { vm: StrengthProgressVM; today: string };

export function StrengthProgressScreen() {
  const { t } = useTranslation("strength");
  const { data, error, reload } = useScreen(async (ctx): Promise<Page> => ({ vm: await getStrengthProgress(ctx), today: ctx.today }), ["strength-progress"]);
  if (!data) return error ? <ScreenError title={t("progress.title")} retry={reload} /> : <StrengthSkeleton title={t("progress.title")} />;
  const { vm, today } = data;
  if (!vm.hasData) return <DetailShell title={t("progress.title")} primary={<EmptyState icon={Dumbbell} body={t("progress.empty")} />} />;
  const columns = vm.weeks.map((w, i) => ({ label: formatDay(w.weekStart, DAY.monthDay), value: w.volumeKg, highlight: i === vm.weeks.length - 1 }));
  return (
    <DetailShell
      title={t("progress.title")}
      primary={
        <SectionShell variant="card" title={t("progress.volume")} info={false}>
          <ColumnChart summary={t("progress.volumeSummary")} data={columns} format="grouped" unit={t("progress.volumeUnit")} tickEvery={3} />
        </SectionShell>
      }
      secondary={[
        <SectionShell key="exercises" variant="section" title={t("progress.exercises")}>
          <Card className="px-4 py-1">
            {vm.exercises.map((e, i) => (
              <ListRow
                key={e.key}
                first={i === 0}
                label={e.name}
                caption={t("progress.caption", { day: dayLabel(e.lastDay, today), count: e.sessions })}
                aside={e.bestE1rm !== null ? t("progress.best", { kg: formatValue("int", e.bestE1rm) }) : undefined}
                href={exerciseHref(e.key)}
              />
            ))}
          </Card>
        </SectionShell>,
      ]}
    />
  );
}

