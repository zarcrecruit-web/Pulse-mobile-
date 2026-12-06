import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { DATA_COLORS, dialColor, recoveryBand } from "@/lib/bands";
import type { HomeVM } from "@/queries/types";
import { Card } from "@/ui/Card";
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
  const parts = vitalParts(vitals).map((p) => {
    const text = t(`hero.${p.key}`, { value: p.value });
    return p.usual === null ? text : `${text} ${t("hero.usual", { usual: p.usual })}`;
  });
  return (
    <Press activeScale={0.98} accessibilityRole="link" accessibilityLabel={tu("dial.recovery")} onPress={() => push(href)}>
      <Card className="flex-row items-center gap-[18px] px-[18px]">
        {/* The ring carries the number; the label sits beside it, so none under it. */}
        <ScoreDial variant="recovery" size="md" label="" value={value} reason={recovery.reason} nightsLeft={nightsLeft} />
        <View className="flex-1 gap-1">
          <Text className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">{tu("dial.recovery")}</Text>
          {band ? (
            <>
              <Text className={`font-numeric text-[22px] font-bold ${DATA_COLORS[dialColor("recovery", value!)].text}`}>{t(`hero.band.${band}`)}</Text>
              {parts.length > 0 && <Text className="text-sm leading-5 text-muted-foreground">{parts.join(" · ")}</Text>}
            </>
          ) : (
            <ReasonPlaceholder reason={recovery.reason} nightsLeft={nightsLeft} size="sm" />
          )}
        </View>
      </Card>
    </Press>
  );
}
