// Home's Training module: today's readiness to train from Recovery and the muscles' freshness, the group that is fresh
// enough, and the last gym session. Home leaves the module out when getTrainingCard is null (no sets in 56 days).
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react-native";
import type { ChipTone } from "@/lib/bands";
import { dayLabel } from "@/lib/format";
import type { TrainingCardVM } from "@/queries/strength";
import { Icon } from "@/ui/Icon";
import { push } from "@/ui/navigate";
import { Press } from "@/ui/Press";
import { CAPTION, LABEL, StatusChip } from "@/ui/metrics/primitives";
import { SectionShell } from "@/ui/shells/SectionShell";
import { Text } from "@/ui/Text";
import { SECONDARY_ROW } from "@/ui/Card";
import { cn } from "@/ui/cn";
import { IconLink } from "../home/parts";
import { gymDayHref, STRENGTH_HREF } from "./links";

const VERDICT_TONE: Record<"ready" | "light" | "rest", ChipTone> = { ready: "optimal", light: "warning", rest: "alert" };

export function TrainingCard({ vm }: { vm: TrainingCardVM }) {
  const { t } = useTranslation("strength");
  const r = vm.readiness;
  const line = r.verdict === null ? null : r.suggest ? t("card.suggest", { group: t(`group.${r.suggest}`) }) : r.verdict === "rest" ? t("card.restBody") : t("card.noSuggest");
  const counts = { fresh: r.fresh.length, recovering: r.recovering.length, loaded: r.loaded.length };
  return (
    <SectionShell variant="card" title={t("card.title")} info={false} action={<IconLink href={STRENGTH_HREF} label={t("card.open")} icon={ChevronRight} />}>
      <View className="gap-3">
        {r.verdict === null ? (
          <Text className="text-[15px] leading-[22px] text-foreground-secondary">{t("card.noRecovery")}</Text>
        ) : (
          <View className="gap-1.5">
            <StatusChip tone={VERDICT_TONE[r.verdict]}>{t(`card.verdict.${r.verdict}`)}</StatusChip>
            {!!line && <Text className="text-[15px] font-semibold leading-[22px]">{line}</Text>}
          </View>
        )}
        <Text accessibilityLabel={t("card.countsLabel", counts)} className={cn(CAPTION, "tabular-nums")}>{t("card.counts", counts)}</Text>
        <Press activeScale={0.96} activeBg="bg-accent" accessibilityRole="link" onPress={() => push(gymDayHref(vm.last.day))} className={cn(SECONDARY_ROW, "min-h-14 flex-row items-center gap-3 px-3 py-2")}>
          <View className="min-w-0 flex-1">
            <Text className={cn(LABEL, "text-foreground-secondary")}>{t("card.last", { day: dayLabel(vm.last.day, vm.day) })}</Text>
            <Text numberOfLines={1} className="text-[15px] font-semibold leading-[22px]">{vm.last.title}</Text>
          </View>
          <Icon icon={ChevronRight} size={18} tone="foreground-secondary" strokeWidth={1.75} />
        </Press>
      </View>
    </SectionShell>
  );
}
