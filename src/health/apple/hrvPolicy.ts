// Whether Apple Health's HRV reaches the Pulse engine. Apple keeps HRV as SDNN (the engine is built on RMSSD) and Zepp
// writes the Helio's only a few times a day, so until the owner has read the Apple Health check over a few nights
// (docs/superpowers/specs/2026-12-03-ios-helio-design.md § 4), no Apple HRV is imported: Recovery shows its "no HRV"
// reason and Stress scores from heart rate alone. The data check reads SDNN directly (runHrvCheck.ios.ts).
export const APPLE_HRV_FOR_SCORING = false;
