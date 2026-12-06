// An activity row that carries a Gym Coach session: the strength workout it joined (strain, times) or the gym day alone
// (no workout, so no time: start === end). Both open the gym day. Other activities draw the kit's ActivityCard as before.
import { useTranslation } from "react-i18next";
import { clock, formatValue } from "@/lib/format";
import { activityHref } from "@/lib/url";
import type { TimelineItem } from "@/queries/types";
import { cn } from "@/ui/cn";
import { Icon } from "@/ui/Icon";
import { ACTIVITY_ICON, ActivityCard, TimelineRow } from "@/ui/metrics/ActivityCard";
import { capTrim } from "@/ui/metrics/primitives";
import { Text } from "@/ui/Text";
import { gymDayHref } from "./links";

type ActivityItem = Extract<TimelineItem, { kind: "activity" }>;
const VALUE_TRIM = capTrim(20, "numeric");

/** One activity on a day's list: the gym row when Gym Coach has the day, else the plain activity card. */
export function ActivityRow({ item, timeZone, fromGym }: { item: ActivityItem; timeZone?: string; fromGym?: boolean }) {
  if (item.gym) return <GymActivityRow item={item as ActivityItem & { gym: NonNullable<ActivityItem["gym"]> }} timeZone={timeZone} fromGym={fromGym} />;
  return <ActivityCard name={item.name} kind={item.activityKind} strain={item.strain} start={item.start} end={item.end} distanceKm={item.distanceKm} paceS={item.paceS} href={activityHref(item.id)} timeZone={timeZone} />;
}

function GymActivityRow({ item, timeZone, fromGym }: { item: ActivityItem & { gym: NonNullable<ActivityItem["gym"]> }; timeZone?: string; fromGym?: boolean }) {
  const { t } = useTranslation("strength");
  // A gym day with no workout has no real time: its row shows the session alone.
  const timed = item.start !== item.end;
  const name = timed ? item.name : t("row.gym");
  const value = formatValue("pct", item.strain.value);
  const [s, e] = timed ? [clock(item.start, timeZone), clock(item.end, timeZone)] : ["", ""];
  return (
    <TimelineRow
      href={gymDayHref(item.gym.day)}
      chipClass="bg-strain"
      barClass="bg-strain"
      chip={
        <>
          <Icon icon={ACTIVITY_ICON[item.activityKind]} size={16} tone="foreground" strokeWidth={1.75} />
          <Text className={cn("font-numeric text-xl font-bold tabular-nums", item.strain.value === null && "text-foreground-secondary")} style={VALUE_TRIM}>{value}</Text>
        </>
      }
      name={name}
      caption={item.gym.title}
      note={fromGym ? t("row.fromGym") : undefined}
      start={s}
      end={e}
      label={timed ? t("row.ariaTime", { name, title: item.gym.title, start: s, end: e }) : t("row.aria", { name, title: item.gym.title })}
    />
  );
}
