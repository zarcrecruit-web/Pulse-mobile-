// Apple Health data `/more/apple-health` (iOS): every Apple Health type the engine doesn't score, read live from the
// last 30 days (src/health/apple/extrasRead.ios.ts) and grouped. Types with no data are left out, never shown as zero.
// Nothing here is stored; the screen reads again each time it opens.
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { EXTRA_GROUPS, EXTRA_TYPES, displayName, displayUnit, type ExtraSummary, type ExtraType } from "@/health/apple/extras";
import { askExtras, extrasAsked, readExtras } from "@/health/apple/extrasRead";
import { FORMATS } from "@/lib/format";
import { Button } from "@/ui/Button";
import { CAPTION } from "@/ui/metrics/primitives";
import { SkeletonText } from "@/ui/Skeleton";
import { DetailShell } from "@/ui/shells/DetailShell";
import { SectionShell } from "@/ui/shells/SectionShell";
import { Text } from "@/ui/Text";
import { BODY } from "../settings/controls";

const BY_ID = new Map<string, ExtraType>(EXTRA_TYPES.map((t) => [t.id, t]));
const clock = () => Date.now();

/** A value in Apple Health's unit, rounded to what the size of the number needs. */
function formatValue(v: number, unit: string | null): string {
  const { label, factor } = displayUnit(unit);
  const x = v * factor;
  const abs = Math.abs(x);
  const n = abs >= 100 ? FORMATS.grouped(Math.round(x)) : abs >= 10 ? FORMATS.decimal1(x) : String(Math.round(x * 100) / 100);
  return label ? `${n} ${label}` : n;
}

function Row({ s }: { s: ExtraSummary }) {
  const { t } = useTranslation("appleData");
  const type = BY_ID.get(s.id);
  if (!type) return null;
  const name = t(`type.${type.name}` as never, { defaultValue: displayName(type.name) }) as string;
  let main: string;
  let sub: string | null = null;
  if (type.kind === "category") {
    main = type.name === "MindfulSession" ? t("minutes", { count: s.count ?? 0 }) : t("times", { count: s.count ?? 0 });
  } else if (type.cumulative) {
    main = t("today", { value: formatValue(s.latest ?? 0, s.unit) });
    sub = s.average === null ? null : t("dailyAvg", { value: formatValue(s.average, s.unit) });
  } else {
    main = t("latest", { value: formatValue(s.latest ?? 0, s.unit) });
    sub = s.average === null ? null : t("avg", { value: formatValue(s.average, s.unit) });
  }
  return (
    <View className="flex-row items-start justify-between gap-3 py-2">
      <Text className="flex-1 text-[15px] leading-[22px] text-foreground">{name}</Text>
      <View className="items-end">
        <Text className="text-[15px] leading-[22px] tabular-nums text-foreground">{main}</Text>
        {sub && <Text className={`${CAPTION} tabular-nums`}>{sub}</Text>}
      </View>
    </View>
  );
}

export function AppleHealthDataScreen() {
  const { t } = useTranslation("appleData");
  const [asked, setAsked] = useState<boolean | null>(null);
  const [rows, setRows] = useState<ExtraSummary[] | null>(null);

  /** Reads whether the sheet was shown, then the 30 days; rows stay null (skeleton) until the read lands. */
  const load = useCallback(async () => {
    const wasAsked = await extrasAsked();
    const read = wasAsked ? await readExtras(clock()).catch(() => []) : [];
    setAsked(wasAsked);
    setRows(read);
  }, []);

  useEffect(() => {
    let live = true;
    void extrasAsked().then(async (wasAsked) => {
      const read = wasAsked ? await readExtras(clock()).catch(() => []) : [];
      if (!live) return;
      setAsked(wasAsked);
      setRows(read);
    });
    return () => {
      live = false;
    };
  }, []);

  const ask = async () => {
    await askExtras().catch(() => {});
    setRows(null);
    setAsked(true);
    await load();
  };

  const groups = EXTRA_GROUPS.map((g) => [g, (rows ?? []).filter((s) => BY_ID.get(s.id)?.group === g)] as const).filter(([, xs]) => xs.length > 0);

  return (
    <View className="flex-1">
      <DetailShell
        title={t("title")}
        primary={
          <View className="w-full gap-3">
            <Text className={BODY}>{t("intro")}</Text>
            {asked === false && (
              <SectionShell variant="card" title={t("allow")} info={false}>
                <Text className={BODY}>{t("allowBody")}</Text>
                <Button className="mt-4" onPress={() => void ask()}>
                  {t("allow")}
                </Button>
              </SectionShell>
            )}
            {asked && rows === null && (
              <View accessibilityElementsHidden className="gap-2">
                <Text className={CAPTION}>{t("reading")}</Text>
                <SkeletonText lh={22} fs={15} className="w-full" />
                <SkeletonText lh={22} fs={15} className="w-3/4" />
              </View>
            )}
            {asked && rows !== null && groups.length === 0 && <Text className={BODY}>{t("empty")}</Text>}
            {groups.map(([g, xs]) => (
              <SectionShell key={g} variant="card" title={t(`group.${g}`)} info={false}>
                {xs.map((s) => (
                  <Row key={s.id} s={s} />
                ))}
              </SectionShell>
            ))}
            {asked && rows !== null && (
              <Button variant="secondary" onPress={() => void ask()}>
                {t("askAgain")}
              </Button>
            )}
          </View>
        }
      />
    </View>
  );
}
