// Muscle Load (/strength): how loaded each muscle still is from the Gym Coach sets, on the body and as a list, and this
// week's effective sets against the healthy range. Without sets it shows why (no Gym Coach data), never a fresh body.
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { Dumbbell, TrendingUp } from "lucide-react-native";
import * as Linking from "expo-linking";
import { DATA_COLORS } from "@/lib/bands";
import { dayLabel } from "@/lib/format";
import { getMuscleLoad, type MuscleLoadVM } from "@/queries/strength";
import type { Sex } from "@/data/types";
import { Card } from "@/ui/Card";
import { DetailShell } from "@/ui/shells/DetailShell";
import { EmptyState } from "@/ui/shells/EmptyState";
import { Text } from "@/ui/Text";
import { useTheme } from "@/ui/theme";
import { Press } from "@/ui/Press";
import { ScreenError } from "../recovery/shared";
import { useScreen } from "../useScreen";
import { CardButtonLink } from "../home/parts";
import { BodyMap } from "./BodyMap";
import { CREDIT_URL, fillFor, type Level } from "./bodyMap";
import { PROGRESS_HREF } from "./links";
import { LevelDot, ListCard, ListRow, RowAside, setsCount, StrengthSkeleton } from "./parts";

const ORDER: Record<Level, number> = { loaded: 0, recovering: 1, fresh: 2 };
const SOURCE_HREF = "/settings?s=source";

type Page = { vm: MuscleLoadVM; sex: Sex; today: string };

export function MuscleLoadScreen() {
  const { t } = useTranslation("strength");
  const { data, error, reload } = useScreen(async (ctx): Promise<Page> => ({ vm: await getMuscleLoad(ctx), sex: ctx.profile.sex, today: ctx.today }), ["strength-load"]);
  if (!data) return error ? <ScreenError title={t("load.title")} retry={reload} /> : <StrengthSkeleton title={t("load.title")} />;
  const { vm, sex, today } = data;
  const info = { title: t("load.title"), body: t("load.info") };
  if (!vm.hasData)
    return (
      <DetailShell
        title={t("load.title")}
        info={info}
        primary={<EmptyState icon={Dumbbell} body={t("load.empty")} action={{ label: t("load.connect"), href: SOURCE_HREF }} />}
      />
    );
  const levels = Object.fromEntries(vm.muscles.map((m) => [m.muscle, m.level]));
  const byLevel = [...vm.muscles].sort((a, b) => ORDER[a.level] - ORDER[b.level] || b.ratio - a.ratio);
  const [low, high] = vm.range;
  return (
    <DetailShell
      title={t("load.title")}
      info={info}
      primary={
        <View className="gap-3.5">
          <Card className="gap-3 px-3 pb-3.5 pt-[18px]">
            <BodyMap sex={sex} levels={levels} />
            <Legend />
          </Card>
          <ListCard title={t("load.byLevel")}>
            {byLevel.map((m, i) => (
              <ListRow
                key={m.muscle}
               
                lead={<LevelDot level={m.level} />}
                label={t(`muscle.${m.muscle}`)}
                caption={m.lastDay ? t("load.lastTrained", { day: dayLabel(m.lastDay, today) }) : t("load.neverTrained")}
                aside={<RowAside top={t(`level.${m.level}`)} bottom={t("load.setsWeek", { count: setsCount(m.weekSets) })} />}
              />
            ))}
          </ListCard>
          <Text className="px-1 text-xs leading-4 text-muted-foreground">{t("load.weeklyInfo", { low, high })}</Text>
          <CardButtonLink href={PROGRESS_HREF} icon={TrendingUp} label={t("load.progress")} />
        </View>
      }
      footer={
        <Press accessibilityRole="link" onPress={() => void Linking.openURL(CREDIT_URL)} className="self-center py-2">
          <Text className="text-center text-xs leading-4 text-muted-foreground">{t("load.credit")}</Text>
        </Press>
      }
    />
  );
}

function Legend() {
  const { t } = useTranslation("strength");
  const { css } = useTheme();
  return (
    <View accessibilityLabel={t("load.legend")} className="flex-row flex-wrap justify-center gap-x-4 gap-y-1">
      {(["fresh", "recovering", "loaded"] as const).map((l) => (
        <View key={l} className="flex-row items-center gap-1.5">
          <View className="size-2.5 rounded-full" style={{ backgroundColor: css(DATA_COLORS[fillFor(l)].css) }} />
          <Text className="text-xs font-medium leading-4 text-foreground-secondary">{t(`level.${l}`)}</Text>
        </View>
      ))}
    </View>
  );
}
