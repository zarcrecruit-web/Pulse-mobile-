// Home's Training module: today's readiness to train from Recovery and the muscles' freshness, the group that is fresh
// enough, and the last gym session. Home leaves the module out when getTrainingCard is null (no sets in 56 days).
// Drawn to the Graphite mockup (docs/design/graphite/Home.html): a title row with the verdict pill, one sentence, the
// freshness chips and the link to Muscle load.
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronRight, Dumbbell } from "lucide-react-native";
import type { ChipTone } from "@/lib/bands";
import { dayLabel } from "@/lib/format";
import type { TrainingCardVM } from "@/queries/strength";
import { Card, SECONDARY_ROW } from "@/ui/Card";
import { cn } from "@/ui/cn";
import { Icon } from "@/ui/Icon";
import { push } from "@/ui/navigate";
import { Press } from "@/ui/Press";
import { LABEL, StatusChip } from "@/ui/metrics/primitives";
import { Text } from "@/ui/Text";
import { gymDayHref, STRENGTH_HREF } from "./links";
import { LevelDot } from "./parts";

const VERDICT_TONE: Record<"ready" | "light" | "rest", ChipTone> = { ready: "accent", light: "warning", rest: "alert" };

export function TrainingCard({ vm }: { vm: TrainingCardVM }) {
  const { t } = useTranslation("strength");
  const r = vm.readiness;
  const line = r.verdict === null ? null : r.suggest ? t("card.suggest", { group: t(`group.${r.suggest}`) }) : r.verdict === "rest" ? t("card.restBody") : t("card.noSuggest");
  const counts = { fresh: r.fresh.length, recovering: r.recovering.length, loaded: r.loaded.length };
  return (
    <Card accessibilityLabel={t("card.title")} className="gap-3.5 p-[18px]">
      <View className="flex-row items-center justify-between gap-3">
        <View className="shrink flex-row items-center gap-2.5">
          <Icon icon={Dumbbell} size={22} tone="accent-orange" strokeWidth={1.8} />
          <Text accessibilityRole="header" numberOfLines={1} className="shrink font-numeric text-[17px] font-bold leading-6">{t("card.title")}</Text>
        </View>
        {r.verdict !== null && (
          <StatusChip tone={VERDICT_TONE[r.verdict]} solid>
            {t(`card.verdict.${r.verdict}`)}
          </StatusChip>
        )}
      </View>
      {r.verdict === null ? (
        <Text className="text-[15px] leading-[22px] text-foreground-secondary">{t("card.noRecovery")}</Text>
      ) : (
        !!line && <Text className="text-[15px] leading-[22px]">{line}</Text>
      )}
      <View accessible accessibilityLabel={t("card.countsLabel", counts)} className="flex-row flex-wrap gap-1.5">
        {(["fresh", "recovering", "loaded"] as const).map((level) => (
          <View key={level} className="flex-row items-center gap-1.5 rounded-full bg-inset px-2.5 py-1.5">
            <LevelDot level={level} size={8} />
            <Text className="text-xs font-semibold leading-4 tabular-nums">{t(`card.chip.${level}`, { count: counts[level] })}</Text>
          </View>
        ))}
      </View>
      <Press accessibilityRole="link" onPress={() => push(STRENGTH_HREF)} className="min-h-11 flex-row items-center self-start">
        <Text className="text-sm font-bold leading-5 text-accent-orange">{t("card.seeLoad")}</Text>
      </Press>
      <Press activeScale={0.96} activeBg="bg-accent" accessibilityRole="link" onPress={() => push(gymDayHref(vm.last.day))} className={cn(SECONDARY_ROW, "min-h-14 flex-row items-center gap-3 px-3 py-2")}>
        <View className="min-w-0 flex-1">
          <Text className={cn(LABEL, "text-foreground-secondary")}>{t("card.last", { day: dayLabel(vm.last.day, vm.day) })}</Text>
          <Text numberOfLines={1} className="text-[15px] font-semibold leading-[22px]">{vm.last.title}</Text>
        </View>
        <Icon icon={ChevronRight} size={18} tone="foreground-secondary" strokeWidth={1.75} />
      </Press>
    </Card>
  );
}
