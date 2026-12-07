// Every Apple Health type Pulse does not score from (the "extras"), for the iOS Apple Health data screen: the
// catalogue, their groups, and the 30-day summary of a type's samples. Pure: no native import, so it runs in Node.
// These are read live from Apple Health when the screen opens and never stored; the engine's own types stay in
// convert.ts APPLE_TYPES and go through the import.
import { APPLE_TYPES } from "./convert";

const Q = "HKQuantityTypeIdentifier";
const C = "HKCategoryTypeIdentifier";

/** Every quantity type the HealthKit library knows (its generated list), short names. */
const QUANTITY = [
  "ActiveEnergyBurned", "AppleExerciseTime", "AppleMoveTime", "AppleSleepingBreathingDisturbances", "AppleSleepingWristTemperature",
  "AppleStandTime", "AppleWalkingSteadiness", "AtrialFibrillationBurden", "BasalBodyTemperature", "BasalEnergyBurned",
  "BloodAlcoholContent", "BloodGlucose", "BloodPressureDiastolic", "BloodPressureSystolic", "BodyFatPercentage", "BodyMass",
  "BodyMassIndex", "BodyTemperature", "CrossCountrySkiingSpeed", "CyclingCadence", "CyclingFunctionalThresholdPower",
  "CyclingPower", "CyclingSpeed", "DietaryBiotin", "DietaryCaffeine", "DietaryCalcium", "DietaryCarbohydrates",
  "DietaryChloride", "DietaryCholesterol", "DietaryChromium", "DietaryCopper", "DietaryEnergyConsumed",
  "DietaryFatMonounsaturated", "DietaryFatPolyunsaturated", "DietaryFatSaturated", "DietaryFatTotal", "DietaryFiber",
  "DietaryFolate", "DietaryIodine", "DietaryIron", "DietaryMagnesium", "DietaryManganese", "DietaryMolybdenum",
  "DietaryNiacin", "DietaryPantothenicAcid", "DietaryPhosphorus", "DietaryPotassium", "DietaryProtein", "DietaryRiboflavin",
  "DietarySelenium", "DietarySodium", "DietarySugar", "DietaryThiamin", "DietaryVitaminA", "DietaryVitaminB12",
  "DietaryVitaminB6", "DietaryVitaminC", "DietaryVitaminD", "DietaryVitaminE", "DietaryVitaminK", "DietaryWater",
  "DietaryZinc", "DistanceCrossCountrySkiing", "DistanceCycling", "DistanceDownhillSnowSports", "DistancePaddleSports",
  "DistanceRowing", "DistanceSkatingSports", "DistanceSwimming", "DistanceWalkingRunning", "DistanceWheelchair",
  "ElectrodermalActivity", "EnvironmentalAudioExposure", "EnvironmentalSoundReduction", "EstimatedWorkoutEffortScore",
  "FlightsClimbed", "ForcedExpiratoryVolume1", "ForcedVitalCapacity", "HeadphoneAudioExposure", "HeartRate",
  "HeartRateRecoveryOneMinute", "HeartRateVariabilityRMSSD", "HeartRateVariabilitySDNN", "Height", "InhalerUsage",
  "InsulinDelivery", "LeanBodyMass", "NumberOfAlcoholicBeverages", "NumberOfTimesFallen", "OxygenSaturation",
  "PaddleSportsSpeed", "PeakExpiratoryFlowRate", "PeripheralPerfusionIndex", "PhysicalEffort", "PushCount",
  "RespiratoryRate", "RestingHeartRate", "RowingSpeed", "RunningGroundContactTime", "RunningPower", "RunningSpeed",
  "RunningStrideLength", "RunningVerticalOscillation", "SixMinuteWalkTestDistance", "StairAscentSpeed", "StairDescentSpeed",
  "StepCount", "SwimmingStrokeCount", "TimeInDaylight", "UVExposure", "UnderwaterDepth", "VO2Max", "WaistCircumference",
  "WalkingAsymmetryPercentage", "WalkingDoubleSupportPercentage", "WalkingHeartRateAverage", "WalkingSpeed",
  "WalkingStepLength", "WaterTemperature", "WorkoutEffortScore",
] as const;

/** Every category type the library knows, short names. */
const CATEGORY = [
  "AbdominalCramps", "Acne", "AppetiteChanges", "AppleStandHour", "AppleWalkingSteadinessEvent", "AudioExposureEvent",
  "BladderIncontinence", "BleedingAfterMenopause", "BleedingAfterPregnancy", "BleedingDuringPregnancy", "Bloating",
  "BreastPain", "CervicalMucusQuality", "ChestTightnessOrPain", "Chills", "Constipation", "Contraceptive", "Coughing",
  "Diarrhea", "Dizziness", "DrySkin", "EnvironmentalAudioExposureEvent", "Fainting", "Fatigue", "Fever",
  "GeneralizedBodyAche", "HairLoss", "HandwashingEvent", "Headache", "HeadphoneAudioExposureEvent", "Heartburn",
  "HighHeartRateEvent", "HotFlashes", "HypertensionEvent", "InfrequentMenstrualCycles", "IntermenstrualBleeding",
  "IrregularHeartRhythmEvent", "IrregularMenstrualCycles", "Lactation", "LossOfSmell", "LossOfTaste", "LowCardioFitnessEvent",
  "LowHeartRateEvent", "LowerBackPain", "MemoryLapse", "MenopausalState", "MenstrualFlow", "MindfulSession", "MoodChanges",
  "Nausea", "NightSweats", "OvulationTestResult", "PelvicPain", "PersistentIntermenstrualBleeding", "Pregnancy",
  "PregnancyTestResult", "ProgesteroneTestResult", "ProlongedMenstrualPeriods", "RapidPoundingOrFlutteringHeartbeat",
  "RunnyNose", "SexualActivity", "ShortnessOfBreath", "SinusCongestion", "SkippedHeartbeat", "SleepAnalysis",
  "SleepApneaEvent", "SleepChanges", "SoreThroat", "ToothbrushingEvent", "VaginalDryness", "Vomiting", "Wheezing",
] as const;

export type ExtraKind = "quantity" | "category";
export type ExtraGroup = "activity" | "heart" | "body" | "breathing" | "mobility" | "nutrition" | "hearing" | "symptoms" | "cycle" | "other";
export const EXTRA_GROUPS: readonly ExtraGroup[] = ["activity", "heart", "body", "breathing", "mobility", "nutrition", "hearing", "symptoms", "cycle", "other"];

export type ExtraType = {
  /** The HealthKit identifier. */
  id: string;
  /** The identifier without its prefix: the i18n key (appleData:type.<name>). */
  name: string;
  kind: ExtraKind;
  group: ExtraGroup;
  /** A daily total (steps, minutes, nutrients) rather than a reading (speed, weight). */
  cumulative: boolean;
};

/** The identifiers the engine already reads through the import. */
const ENGINE_IDS = new Set(Object.values(APPLE_TYPES).flatMap((r) => r?.ids ?? []));

const CUMULATIVE = /^(Dietary|Distance|Apple(Exercise|Move|Stand)Time$|StepCount$|FlightsClimbed$|PushCount$|SwimmingStrokeCount$|NumberOf|InhalerUsage$|InsulinDelivery$|TimeInDaylight$|ActiveEnergy|BasalEnergy)/;

const HEART = /^(HeartRate|RestingHeartRate|WalkingHeartRate|AtrialFibrillation|PeripheralPerfusion|HighHeartRate|LowHeartRate|IrregularHeartRhythm|LowCardioFitness|HypertensionEvent|BloodPressure|RapidPounding|SkippedHeartbeat|ChestTightness|VO2Max)/;
const CYCLE = /(Menstrua|Ovulation|Pregnancy|Progesterone|CervicalMucus|Contraceptive|Lactation|Menopaus|IntermenstrualBleeding|SexualActivity|BasalBodyTemperature|HotFlashes|NightSweats|VaginalDryness|Bleeding)/;
const SYMPTOMS = new Set<string>([
  "AbdominalCramps", "Acne", "AppetiteChanges", "BladderIncontinence", "Bloating", "BreastPain", "Chills", "Constipation",
  "Coughing", "Diarrhea", "Dizziness", "DrySkin", "Fainting", "Fatigue", "Fever", "GeneralizedBodyAche", "HairLoss",
  "Headache", "Heartburn", "LossOfSmell", "LossOfTaste", "LowerBackPain", "MemoryLapse", "MoodChanges", "Nausea",
  "PelvicPain", "RunnyNose", "ShortnessOfBreath", "SinusCongestion", "SleepChanges", "SoreThroat", "Vomiting", "Wheezing",
]);

export function groupOf(name: string): ExtraGroup {
  if (name.startsWith("Dietary")) return "nutrition";
  if (CYCLE.test(name)) return "cycle";
  if (HEART.test(name)) return "heart";
  if (SYMPTOMS.has(name)) return "symptoms";
  if (/(Audio|Sound|Headphone|UVExposure|TimeInDaylight)/.test(name)) return "hearing";
  if (/(Breathing|Respiratory|Expiratory|VitalCapacity|InhalerUsage|OxygenSaturation|SleepApnea)/.test(name)) return "breathing";
  if (/^(Walking(Speed|StepLength|Asymmetry|DoubleSupport)|AppleWalkingSteadiness|Stair|SixMinuteWalk|NumberOfTimesFallen)/.test(name)) return "mobility";
  if (/^(BodyMass|BodyFat|LeanBodyMass|Height|WaistCircumference|BodyTemperature|AppleSleepingWristTemperature|BloodGlucose|BloodAlcohol|InsulinDelivery|ElectrodermalActivity)/.test(name)) return "body";
  if (/(Distance|Speed|Power|Cadence|Stride|Oscillation|GroundContact|Stroke|Push|Step|Flights|Energy|Apple(Exercise|Move|Stand)|Effort|Underwater|WaterTemperature)/.test(name)) return "activity";
  return "other";
}

const extra = (prefix: string, kind: ExtraKind) => (name: string): ExtraType => ({
  id: `${prefix}${name}`,
  name,
  kind,
  group: groupOf(name),
  cumulative: kind === "quantity" && CUMULATIVE.test(name),
});

/** Every Apple Health type the engine doesn't read, in the order the screen lists them within a group. */
export const EXTRA_TYPES: readonly ExtraType[] = [...QUANTITY.map(extra(Q, "quantity")), ...CATEGORY.map(extra(C, "category"))].filter(
  (t) => !ENGINE_IDS.has(t.id),
);

/** "DietaryVitaminB12" → "Vitamin B12": the English name when the i18n catalogue has none. */
export function displayName(name: string): string {
  return name
    .replace(/^Dietary/, "")
    .replace(/^Apple/, "")
    .replace(/([a-z])([A-Z0-9])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
}

/** One sample as the screen sums it: a quantity's value in `unit`, or a category sample (value unused). */
export type ExtraSample = { start: number; end: number; value?: number };

export type ExtraSummary = {
  id: string;
  /** The unit Apple Health reported (its preferred unit for the type); null for categories. */
  unit: string | null;
  /** The newest sample's start (ms). */
  latestAt: number;
  /** Readings: the newest value. Totals: today's total (0 when nothing today). Categories: null. */
  latest: number | null;
  /** Readings: the 30-day mean. Totals: the mean of the days that have data. Categories: null. */
  average: number | null;
  /** Categories: how many entries in the 30 days (MindfulSession: minutes). Quantities: null. */
  count: number | null;
};

const dayKey = (ms: number, offsetMin: number) => Math.floor((ms - offsetMin * 60_000) / 86_400_000);

/**
 * A type's 30 days of samples as the screen shows them, or null when there are none. `offsetMin` is
 * Date#getTimezoneOffset (minutes behind UTC), so "today" is the phone's local day.
 */
export function summarize(t: ExtraType, samples: readonly ExtraSample[], unit: string | null, now: number, offsetMin: number): ExtraSummary | null {
  const xs = samples.filter((s) => Number.isFinite(s.start) && s.start <= now);
  if (xs.length === 0) return null;
  const newest = xs.reduce((a, b) => (b.start > a.start ? b : a));
  const base = { id: t.id, unit: t.kind === "quantity" ? unit : null, latestAt: newest.start };
  if (t.kind === "category") {
    const count = t.name === "MindfulSession" ? Math.round(xs.reduce((n, s) => n + Math.max(0, s.end - s.start), 0) / 60_000) : xs.length;
    return { ...base, latest: null, average: null, count };
  }
  const vs = xs.filter((s) => typeof s.value === "number" && Number.isFinite(s.value));
  if (vs.length === 0) return null;
  if (!t.cumulative) {
    const mean = vs.reduce((n, s) => n + (s.value as number), 0) / vs.length;
    const last = vs.reduce((a, b) => (b.start > a.start ? b : a));
    return { ...base, latest: last.value as number, average: mean, count: null };
  }
  const byDay = new Map<number, number>();
  for (const s of vs) byDay.set(dayKey(s.start, offsetMin), (byDay.get(dayKey(s.start, offsetMin)) ?? 0) + (s.value as number));
  const total = [...byDay.values()].reduce((a, b) => a + b, 0);
  return { ...base, latest: byDay.get(dayKey(now, offsetMin)) ?? 0, average: total / byDay.size, count: null };
}

/** Apple Health's unit as the screen writes it, and the factor to apply (its percent is a fraction). */
export function displayUnit(unit: string | null): { label: string; factor: number } {
  switch (unit) {
    case null: return { label: "", factor: 1 };
    case "%": return { label: "%", factor: 100 };
    case "count": return { label: "", factor: 1 };
    case "count/min": return { label: "/min", factor: 1 };
    case "degC": return { label: "°C", factor: 1 };
    case "degF": return { label: "°F", factor: 1 };
    case "dBASPL": return { label: "dB", factor: 1 };
    default: return { label: unit, factor: 1 };
  }
}
