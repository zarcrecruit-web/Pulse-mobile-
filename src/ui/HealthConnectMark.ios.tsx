import { HeartPulse } from "lucide-react-native";
import { useTheme } from "./theme";

// iOS: the source there is Apple Health, so Google's Health Connect icon (HealthConnectMark.tsx) must not show. Apple's
// own artwork may only be used as its guidelines set out, so this draws a neutral heart from the app's icon set instead,
// in the brand colour. Metro picks this file over HealthConnectMark.tsx on iOS.
export function HealthConnectMark({ size = 20 }: { size?: number }) {
  const { c } = useTheme();
  return <HeartPulse size={size} color={c.primary} strokeWidth={2} />;
}
