// Small pieces the strength pages share: a ruled list row inside a card, the freshness chip, the loading state.
import type { ReactNode } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react-native";
import { i18n } from "@/i18n/config";
import type { ChipTone } from "@/lib/bands";
import { formatValue } from "@/lib/format";
import { cn } from "@/ui/cn";
import { Icon } from "@/ui/Icon";
import { push } from "@/ui/navigate";
import { Press } from "@/ui/Press";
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

/** One row of a list card: label and caption left, an aside right; a link when `href` is given. */
export function ListRow({ label, caption, aside, href, first }: { label: string; caption?: string; aside?: ReactNode; href?: string; first?: boolean }) {
  const body = (
    <>
      <View className="min-w-0 flex-1">
        <Text numberOfLines={2} className="text-[15px] font-semibold leading-[22px]">{label}</Text>
        {!!caption && <Text className="text-[13px] leading-[18px] tabular-nums text-muted-foreground">{caption}</Text>}
      </View>
      {typeof aside === "string" ? <Text className="shrink-0 font-numeric text-[13px] font-semibold tabular-nums text-foreground-secondary">{aside}</Text> : aside}
      {!!href && <Icon icon={ChevronRight} size={18} tone="muted-foreground" strokeWidth={1.75} />}
    </>
  );
  const cls = cn("min-h-13 flex-row items-center gap-3 py-2", !first && "border-t border-border");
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
