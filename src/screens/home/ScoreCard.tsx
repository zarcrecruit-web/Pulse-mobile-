import { View } from "react-native";
import { useTranslation } from "react-i18next";
import type { Metric } from "@/queries/types";
import { formatValue } from "@/lib/format";
import { Card } from "@/ui/Card";
import { ReasonPlaceholder } from "@/ui/metrics/ReasonPlaceholder";
import { push } from "@/ui/navigate";
import { Press } from "@/ui/Press";
import { Text } from "@/ui/Text";
import { barFraction } from "./hero";

/** A half-width Strain or Sleep card (spec §7.29): label, value, a 6 px bar. Strain prints its real value and fills at 100; a null metric shows its reason and an empty bar. */
export function ScoreCard({ variant, metric, href }: { variant: "strain" | "sleep"; metric: Metric<number>; href: string }) {
  const { t } = useTranslation("ui");
  const label = t(`dial.${variant}`);
  const value = metric.value;
  const text = value === null ? null : `${formatValue("int", value)}${variant === "strain" ? "%" : ""}`;
  return (
    <Press activeScale={0.98} accessibilityRole="link" accessibilityLabel={text === null ? label : `${label} ${text}`} onPress={() => push(href)} className="flex-1">
      <Card className="px-[14px] py-[14px]">
        <Text className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground">{label}</Text>
        {text === null ? (
          <View className="mt-1 min-h-9 justify-center">
            <ReasonPlaceholder reason={metric.reason} nightsLeft={metric.nightsLeft} size="sm" />
          </View>
        ) : (
          <Text className="mt-1 font-numeric text-[30px] font-bold leading-9 tabular-nums">{text}</Text>
        )}
        <View className="mt-2.5 h-1.5 rounded-[3px] bg-dial-track">
          <View className={`h-1.5 rounded-[3px] ${variant === "strain" ? "bg-strain" : "bg-sleep"}`} style={{ width: `${barFraction(value) * 100}%` }} />
        </View>
      </Card>
    </Press>
  );
}
