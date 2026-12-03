// Whether Apple Health's HRV reaches the Pulse engine. Apple keeps HRV as SDNN (the engine is built on RMSSD) and Zepp
// writes the Helio's only a few times a day, so until the owner has read the Apple Health check over a few nights
// (docs/superpowers/specs/2026-12-03-ios-helio-design.md § 4), Recovery and Stress show their "no HRV" reasons.
export const APPLE_HRV_FOR_SCORING = false;
