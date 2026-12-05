// Apple Health samples as Pulse reads them: the fields of @kingstinct/react-native-healthkit's samples that the
// conversion uses, with no native import, so src/health/apple/convert.ts and its tests run in plain Node.

/** The app or device that wrote a sample (HKSource). */
export type AppleSource = { bundleIdentifier: string; name: string };

/** A quantity sample (`quantity`, in the unit Pulse asked for) or a category sample (`value`). */
export type AppleSample = { uuid: string; /** The HealthKit identifier the sample was read under (a read can span several). */ typeId: string; startDate: Date; endDate: Date; source: AppleSource; quantity?: number; value?: number };

/** An HKWorkout: `activityType` is HKWorkoutActivityType's raw value. */
export type AppleWorkout = AppleSample & { activityType: number };

/** HKCategoryValueSleepAnalysis. */
export const APPLE_SLEEP = { inBed: 0, asleepUnspecified: 1, awake: 2, asleepCore: 3, asleepDeep: 4, asleepREM: 5 } as const;
