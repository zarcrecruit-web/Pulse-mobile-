// Android and tests: Apple Health's extras don't exist here (Metro picks extrasRead.ios.ts on iOS).
import type { ExtraSummary } from "./extras";

export const extrasSupported = false;
export const extrasAsked = async (): Promise<boolean> => false;
export const askExtras = async (): Promise<void> => {};
export const readExtras = async (_now: number): Promise<ExtraSummary[]> => [];
