import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { DATA_COLORS, dialColor, recoveryBand } from "@/lib/bands";
import type { HomeVM } from "@/queries/types";
import { Card } from "@/ui/Card";
import { reasonCopy } from "@/lib/reasons";
import { ReasonPlaceholder } from "@/ui/metrics/ReasonPlaceholder";
import { ScoreDial } from "@/ui/metrics/ScoreDial";
import { push } from "@/ui/navigate";
import { Press } from "@/ui/Press";
import { Text } from "@/ui/Text";
import { vitalParts } from "./hero";

/** Home's Recovery hero (spec §7.29): the ring, the band word and the HRV / resting HR line; one link to Recovery. A null Recovery shows its reason and no band word. */
export function RecoveryHero({ recovery, nightsLeft, vitals, href }: { recovery: HomeVM["dials"]["recovery"]; nightsLeft?: number; vitals: HomeVM["dials"]["vitals"]; href: string }) {
  const { t } = useTranslation("home");
  const { t: tu } = useTranslation("ui");
  const value = recovery.value;
  const band = value === null ? null : recoveryBand(value);
  const parts = vitalParts(vitals).map((p) => (p.usual === null ? t(`hero.${p.key}`, { value: p.value }) : t(`hero.${p.key}Usual`, { value: p.value, usual: p.usual })));
  // One or two parts: the join keys own the separator, so each language places it (and any sentence stop) itself.
  const line = parts.length === 2 ? t("hero.join", { first: parts[0], second: parts[1] }) : (parts[0] ?? "");
  const spoken = parts.length === 2 ? t("hero.ariaJoin", { first: parts[0], second: parts[1] }) : (parts[0] ?? "");
  const aria =
    band !== null && value !== null
      ? spoken
        ? t("hero.ariaVitals", { value: Math.round(value), band: t(`hero.band.${band}`), vitals: spoken })
        : t("hero.aria", { value: Math.round(value), band: t(`hero.band.${band}`) })
      : t("hero.ariaReason", { reason: reasonCopy(recovery.reason, nightsLeft).long });
  return (
    <Press activeScale={0.98} accessibilityRole="link" accessibilityLabel={aria} onPress={() => push(href)}>
      <Card className="flex-row items-center gap-[18px] px-[18px]">
        {/* The ring carries the number; the label sits beside it, so none under it. */}
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <ScoreDial variant="recovery" size="hero" value={value} reason={recovery.reason} nightsLeft={nightsLeft} />
        </View>
        <View className="flex-1 gap-1">
          <Text className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">{tu("dial.recovery")}</Text>
          {band !== null && value !== null ? (
            <>
              <Text className={`font-numeric text-[22px] font-bold ${DATA_COLORS[dialColor("recovery", value)].text}`}>{t(`hero.band.${band}`)}</Text>
              {line !== "" && <Text className="text-sm leading-5 text-muted-foreground">{line}</Text>}
            </>
          ) : (
            <ReasonPlaceholder reason={recovery.reason} nightsLeft={nightsLeft} size="sm" />
          )}
        </View>
      </Card>
    </Press>
  );
}
