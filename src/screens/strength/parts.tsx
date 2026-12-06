// Small pieces the strength pages share: a ruled list row inside a card, the freshness chip, the loading state.
import type { ReactNode } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react-native";
import { i18n } from "@/i18n/config";
import type { ChipTone } from "@/lib/bands";
import { formatValue } from "@/lib/format";
import { DATA_COLORS } from "@/lib/bands";
import { Card } from "@/ui/Card";
import { cn } from "@/ui/cn";
import { Icon } from "@/ui/Icon";
import { push } from "@/ui/navigate";
import { Press } from "@/ui/Press";
import { useTheme } from "@/ui/theme";
import { Skeleton } from "@/ui/Skeleton";
import { StatusChip } from "@/ui/metrics/primitives";
import { DetailShell } from "@/ui/shells/DetailShell";
import { Text } from "@/ui/Text";
import type { Level } from "./bodyMap";

export const LEVEL_TONE: Record<Level, ChipTone> = { fresh: "fresh", recovering: "recovering", loaded: "loaded" };

/** Sets as a short number: whole when whole, else one decimal (a helping muscle's set counts as half). */
export const setsCount = (n: number) => Math.round(n * 10) / 10;

/** "60 kg × 8", or "× 12" for a bodyweight set. */
export const setText = (kg: number, reps: number) =>
  kg > 0 ? i18n.t("strength:day.set", { kg: formatValue("decimal1", kg).replace(/[.,]0$/, ""), reps }) : i18n.t("strength:day.setBodyweight", { reps });

export function LevelChip({ level }: { level: Level }) {
  const { t } = useTranslation("strength");
  return <StatusChip tone={LEVEL_TONE[level]}>{t(`level.${level}`)}</StatusChip>;
}

/** A card of ruled rows with its title inside (the mockups' "Exercises", "By muscle", "History"). */
export function ListCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="px-[18px] pb-1 pt-3.5">
      <Text accessibilityRole="header" className="mb-1.5 font-numeric text-[17px] font-bold leading-6">{title}</Text>
      {children}
    </Card>
  );
}

/** A freshness dot in its tone (fresh, recovering or loaded). */
export function LevelDot({ level, size = 10 }: { level: Level; size?: number }) {
  const { css } = useTheme();
  return <View accessibilityElementsHidden className="rounded-full" style={{ width: size, height: size, backgroundColor: css(DATA_COLORS[level].css) }} />;
}

/** The right side of a row: a figure over a one-line caption ("70.0" over "est. 1RM kg"). */
export function RowAside({ top, bottom, numeric }: { top: string; bottom?: string; numeric?: boolean }) {
  return (
    <View className="shrink-0 items-end">
      <Text className={cn(numeric ? "font-numeric text-base font-bold leading-6" : "text-[13px] font-bold leading-[18px]", "tabular-nums")}>{top}</Text>
      {!!bottom && <Text className="text-xs leading-4 text-muted-foreground">{bottom}</Text>}
    </View>
  );
}

/** A figure over its label: the stat grids' tile. */
export function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <View className="min-w-0 flex-1">
      <Text numberOfLines={1} adjustsFontSizeToFit className="font-numeric text-xl font-bold leading-7 tabular-nums">{value}</Text>
      <Text numberOfLines={2} className="text-xs leading-4 text-foreground-secondary">{label}</Text>
    </View>
  );
}

/**
 * One row of a list card: label (with an optional pill beside it) and caption left, an aside right; a link when `href` is given.
 * `lead` is a mark before the label (a freshness dot). Rows are ruled; `first` leaves the top rule off.
 */
export function ListRow({ label, caption, aside, href, first, lead, badge }: { label: string; caption?: string; aside?: ReactNode; href?: string; first?: boolean; lead?: ReactNode; badge?: ReactNode }) {
  const body = (
    <>
      {lead}
      <View className="min-w-0 flex-1">
        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
          <Text numberOfLines={2} className="shrink text-[15px] font-semibold leading-[22px]">{label}</Text>
          {badge}
        </View>
        {!!caption && <Text className="text-[13px] leading-[18px] tabular-nums text-muted-foreground">{caption}</Text>}
      </View>
      {typeof aside === "string" ? <Text className="shrink-0 font-numeric text-[13px] font-semibold tabular-nums text-foreground-secondary">{aside}</Text> : aside}
      {!!href && <Icon icon={ChevronRight} size={18} tone="muted-foreground" strokeWidth={1.75} />}
    </>
  );
  const cls = cn("min-h-13 flex-row items-center gap-3 py-[11px]", !first && "border-t border-border");
  return href ? (
    <Press activeBg="bg-fill-faint" accessibilityRole="link" onPress={() => push(href)} className={cls}>{body}</Press>
  ) : (
    <View accessible className={cls}>{body}</View>
  );
}

/** A strength page while its data loads: its title and two section skeletons. */
export function StrengthSkeleton({ title }: { title: string }) {
  return (
    <DetailShell
      loading
      title={title}
      primary={
        <View accessibilityElementsHidden className="gap-3">
          <Skeleton className="h-56 rounded-2xl bg-skeleton" />
          <Skeleton className="h-40 rounded-2xl bg-skeleton" />
        </View>
      }
    />
  );
}
