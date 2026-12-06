import { i18n } from "@/i18n/config";
import { Moon } from "lucide-react-native";
import { clock, durationWords, hmm } from "@/lib/format";
import { Icon } from "../Icon";
import { Text } from "../Text";
import { TimelineRow, TimelineSkeleton } from "./ActivityCard";

export type SleepCardProps = {
  kind: "sleep" | "nap";
  /** Time asleep, minutes. */
  minutes: number;
  /** Epoch ms. */
  start: number;
  end: number;
  /** `/sleep?d=` for the main sleep (dayHref), `/sleep/nap/[id]` for a nap (napHref). */
  href: string;
  timeZone?: string;
};

/** Sleep or nap row on the day's timeline (spec §5.12). */
export function SleepCard({ kind, minutes, start, end, href, timeZone }: SleepCardProps) {
  const name = i18n.t(kind === "nap" ? "ui:timeline.nap" : "ui:timeline.sleep");
  const s = clock(start, timeZone);
  const e = clock(end, timeZone);
  return (
    <TimelineRow
      href={href}
      // Sleep chip: 85 % sleep over the row; on-strain text (dark #121416 / white) is 6.1 : 1 dark, 4.6 : 1 light (palette.test.ts).
      chipClass="bg-sleep/85"
      barClass="bg-foreground/80"
      chip={
        <>
          <Icon icon={Moon} size={16} tone="on-strain" strokeWidth={1.75} />
          <Text className="font-numeric text-xl font-bold leading-6 tabular-nums text-on-strain">{hmm(minutes)}</Text>
        </>
      }
      name={name}
      start={s}
      end={e}
      label={i18n.t("ui:timeline.sleepAria", { name, duration: durationWords(minutes), start: s, end: e })}
    />
  );
}
SleepCard.Skeleton = TimelineSkeleton;
