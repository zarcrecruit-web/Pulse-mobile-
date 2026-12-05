// The owner's Gym Coach key (Settings › Pulse app on gym.zarc.qa), in expo-secure-store like the coach's key
// (src/coach/storage.ts): never logged, never in a URL or an error.
import * as SecureStore from "expo-secure-store";

const GYM_KEY = "pulse.gym.key";

/** The saved key, or null (none saved, or the keystore can no longer read it: the person adds it again). */
export async function getGymKey(): Promise<string | null> {
  return SecureStore.getItemAsync(GYM_KEY).catch(() => null);
}

export async function setGymKey(key: string): Promise<void> {
  await SecureStore.setItemAsync(GYM_KEY, key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}

export async function clearGymKey(): Promise<void> {
  await SecureStore.deleteItemAsync(GYM_KEY).catch(() => {});
}
