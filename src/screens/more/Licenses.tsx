// Open-source licences `/more/licenses` (from More › About): Pulse's own licence with its Required Notice lines, and the
// notices of the works it ships (src/lib/notices.ts), as LICENSE's PolyForm Noncommercial terms and the MIT, Apache-2.0,
// BSD and OFL licences ask. Each entry opens its source. The notice lines are legal text and stay untranslated.
import { Linking, Platform, View } from "react-native";
import { useTranslation } from "react-i18next";
import { ArrowUpRight } from "lucide-react-native";
import { noticesFor } from "@/lib/notices";
import { Icon } from "@/ui/Icon";
import { CAPTION } from "@/ui/metrics/primitives";
import { Press } from "@/ui/Press";
import { DetailShell } from "@/ui/shells/DetailShell";
import { SectionShell } from "@/ui/shells/SectionShell";
import { Text } from "@/ui/Text";
import { BODY } from "../settings/controls";

export function LicensesScreen() {
  const { t } = useTranslation("more");
  return (
    <View className="flex-1">
      <DetailShell
        title={t("licenses.title")}
        primary={
          <View className="w-full gap-3">
            <Text className={BODY}>{t("licenses.intro")}</Text>
            {noticesFor(Platform.OS).map((n) => (
              <SectionShell key={n.name} variant="card" title={n.name} info={false}>
                <Text className="text-[15px] font-semibold leading-[22px] text-foreground">{n.license}</Text>
                {n.lines.map((l) => (
                  <Text key={l} selectable className={`${CAPTION} mt-1`}>
                    {l}
                  </Text>
                ))}
                <Press
                  accessibilityRole="link"
                  accessibilityLabel={t("licenses.openLabel", { name: n.name })}
                  onPress={() => void Linking.openURL(n.url).catch(() => {})}
                  className="mt-2 min-h-11 flex-row items-center gap-1"
                >
                  <Text className="text-[13px] font-semibold leading-5 text-foreground-secondary">{t("licenses.open")}</Text>
                  <Icon icon={ArrowUpRight} size={14} tone="secondary-foreground" />
                </Press>
              </SectionShell>
            ))}
          </View>
        }
      />
    </View>
  );
}
