// Settings › Data source › Gym Coach: the owner's key (pasted, kept in secure storage, never shown, logged or reported,
// and never offered to iOS Password AutoFill, which could save it to the synced iCloud Keychain),
// Test (one request for today), the import's state (last good sync, the last failure as a sentence) and Remove (the key,
// the gym rows Pulse read and the sync marks). The import itself runs with every sync (src/gym/syncGym.ts).
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { useTranslation } from "react-i18next";
import { clearGymKey, getGymKey, setGymKey } from "@/gym/key";
import { fetchGym, GymError } from "@/gym/fetchGym";
import { forgetGymSync, gymStatus } from "@/gym/syncGym";
import { ago } from "@/lib/format";
import { todayIn } from "@/lib/url";
import { appState, appStore, dataChanged, refresh, useApp, useDataVersion, whenIdle } from "@/state/app";
import { Button } from "@/ui/Button";
import { cn } from "@/ui/cn";
import { CAPTION } from "@/ui/metrics/primitives";
import { Card } from "@/ui/Card";
import { Text } from "@/ui/Text";
import { toast } from "@/ui/Toast";
import { gymErrorText } from "@/screens/strength/links";
import { ConfirmDialog, HINT, TextField } from "./controls";

type Status = Awaited<ReturnType<typeof gymStatus>>;
/** Wider than any stored day: Remove clears every Gym Coach row Pulse holds. */
const ALL: [string, string] = ["0000-01-01", "9999-12-31"];

export function GymCoachSource({ now }: { now: number }) {
  const { t } = useTranslation("strength");
  const sample = useApp((s) => s.source === "demo");
  const syncing = useApp((s) => s.status === "syncing");
  const version = useDataVersion();
  const [status, setStatus] = useState<Status | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"save" | "test" | "remove" | null>(null);
  const [confirm, setConfirm] = useState(false);

  const read = useCallback(() => gymStatus().then(setStatus, () => setStatus(null)), []);
  // Re-read after every sync and write (the data version), so a sync's success or failure shows here.
  useEffect(() => void read(), [read, version, syncing]);

  const save = async () => {
    const key = draft.trim();
    if (!key) return;
    setBusy("save");
    try {
      await setGymKey(key);
      setDraft("");
      toast.success(t("source.saved"));
    } catch {
      toast.error(t("source.failed"));
    }
    setBusy(null);
    await read();
    if (!sample) await refresh();
    await read();
  };

  const test = async () => {
    const key = draft.trim() || (await getGymKey());
    if (!key) return;
    setBusy("test");
    try {
      const day = todayIn(appState().profile?.timeZone);
      await fetchGym(key, day, day);
      toast.success(t("source.testOk"));
    } catch (e) {
      toast.error(gymErrorText(e instanceof GymError ? e.code : "unknown"));
    }
    setBusy(null);
  };

  // A sync in flight would write its days back after they were cleared, so Remove waits for it. The rows go first and the
  // key last: if a step fails the key is still saved, so Remove stays on screen to try again. syncGym re-reads the key
  // before it writes, so a sync that starts meanwhile and outlives the key writes nothing.
  const remove = async () => {
    setBusy("remove");
    try {
      await whenIdle();
      await appStore().replaceGymDays(ALL[0], ALL[1], [], []);
      await forgetGymSync();
      await clearGymKey();
      toast.success(t("source.removed"));
    } catch {
      toast.error(t("error.unknown"));
    }
    setBusy(null);
    setConfirm(false);
    await read();
    dataChanged();
  };

  const connected = !!status?.connected;
  const line = !connected ? t("source.notConnected") : status.lastSync ? t("source.syncedAgo", { ago: ago(status.lastSync * 1000, Math.max(now, status.lastSync * 1000)) }) : t("source.notSynced");
  const failing = connected && !!status.lastError && !syncing;
  return (
    <View className="gap-3.5">
      <Card className="px-[18px] py-4">
        <View className="flex-row items-center justify-between gap-3">
          <Text accessibilityRole="header" className="shrink font-numeric text-[17px] font-bold leading-6">{connected ? t("source.connected") : t("source.title")}</Text>
          {connected && (
            <View className="flex-row items-center gap-1.5">
              <View accessibilityElementsHidden className={cn("size-2 rounded-full", failing ? "bg-recovery-red" : "bg-accent-orange")} />
              <Text className={cn("text-[13px] font-semibold leading-[18px]", failing ? "text-recovery-red-text" : "text-accent-orange")}>{failing ? t("source.notWorking") : status?.lastSync ? t("source.working") : t("source.ready")}</Text>
            </View>
          )}
        </View>
        <Text numberOfLines={1} className="mt-2 text-sm leading-5 tabular-nums text-foreground-secondary">{syncing && connected ? t("source.syncing") : line}</Text>
        <Text className="mt-1 text-sm leading-5 text-foreground-secondary">{sample ? t("source.demo") : t("source.body")}</Text>
        {!sample && <Text className="mt-1 text-sm leading-5 text-foreground-secondary">{t("source.readOnly")}</Text>}
        {failing && (
          <Text accessibilityRole="alert" className={cn(CAPTION, "mt-3 text-recovery-red-text")}>
            {t("source.lastError", { error: gymErrorText(status.lastError ?? "unknown") })}
          </Text>
        )}
      </Card>
      <Card className="gap-3 px-[18px] py-4">
        <Text className="text-sm font-semibold leading-5">{t("source.keyFrom")}</Text>
        <TextField
          value={draft}
          onChangeText={setDraft}
          placeholder={t("source.keyPlaceholder")}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="off"
          importantForAutofill="no"
          textContentType="none"
          accessibilityLabel={t("source.keyLabel")}
          onSubmitEditing={() => void save()}
        />
        {connected && <Text className={HINT}>{t("source.keySaved")}</Text>}
        <Text className={HINT}>{t("source.keyHint")}</Text>
        <View className="flex-row gap-2.5">
          <Button className="h-12 flex-1" disabled={!draft.trim() || busy !== null} onPress={() => void save()}>
            {t("source.save")}
          </Button>
          <Button variant="outline" className="h-12 flex-1" disabled={(!connected && !draft.trim()) || busy !== null} onPress={() => void test()}>
            {busy === "test" ? t("source.testing") : t("source.test")}
          </Button>
        </View>
      </Card>
      <Card className="flex-row items-start gap-2.5 px-[18px] py-4">
        <View accessibilityElementsHidden className="mt-[7px] size-2 rounded-full bg-recovery-red" />
        <View className="min-w-0 flex-1">
          <Text className="text-[15px] font-semibold leading-[22px]">{t("source.noteTitle")}</Text>
          <Text className="mt-0.5 text-[13px] leading-[19px] text-foreground-secondary">{t("source.noteBody")}</Text>
        </View>
      </Card>
      {connected && (
        <Button variant="outline" className={cn("h-12", syncing && "opacity-50")} textClassName="text-recovery-red-text" onPress={() => busy === null && !syncing && setConfirm(true)}>
          {t("source.remove")}
        </Button>
      )}
      <ConfirmDialog
        open={confirm}
        title={t("source.removeTitle")}
        description={t("source.removeBody")}
        confirmLabel={t("source.removeConfirm")}
        pendingLabel={t("source.removeConfirm")}
        pending={busy === "remove"}
        onCancel={() => setConfirm(false)}
        onConfirm={() => void remove()}
      />
    </View>
  );
}
