import { cleanSignature, type Signature } from './integrity';
import { GLUCOSE, type GlucoseMoment, type Sev, type TargetGroup } from './clinical';
import { isObject, text, uid, type DiabetesMode, type ElderlyCare } from './readings';

export const MOMENTS: GlucoseMoment[] = ['fasting', 'preMeal', 'postMeal', 'bedtime', 'random'];
export const GLUCOSE_TAGS = ['normal', 'shaky', 'dizzy', 'thirsty', 'exercise', 'medDose'] as const;
export type GlucoseTag = (typeof GLUCOSE_TAGS)[number];
export interface Glucose extends Partial<Signature> { id: string; dt: string; value: number; moment: GlucoseMoment; tags: GlucoseTag[]; note: string }

/**
 * hypo2/hypo1: hypoglycaemia levels, in any profile. ref*: fasting reference when there is no diabetes diagnosis
 * (never a diagnosis: capillary glucose does not confirm one). target*: SBD targets during treatment. none: value only.
 */
export type GlucoseKey = 'hypo2' | 'hypo1' | 'ref' | 'refAttention' | 'refHigh' | 'inTarget' | 'belowTarget' | 'aboveTarget' | 'none';

export function cleanGlucose(x: unknown): Glucose | null {
  if (!isObject(x)) return null;
  const value = Number(x.value), dt = text(x.dt), moment = text(x.moment) as GlucoseMoment;
  if (!Number.isInteger(value) || value < GLUCOSE.limits[0] || value > GLUCOSE.limits[1]) return null;
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(dt) || !MOMENTS.includes(moment)) return null;
  const tags = (Array.isArray(x.tags) ? x.tags.map(text) : []).filter((t): t is GlucoseTag => (GLUCOSE_TAGS as readonly string[]).includes(t));
  return { id: text(x.id) || uid(), dt, value, moment, tags: [...new Set(tags)], note: text(x.note).slice(0, 200), ...cleanSignature(x) };
}

/** Which SBD target column applies; the older-adult status is the one the person chose. */
export function targetGroup(ageYears: number | null, care?: ElderlyCare): TargetGroup {
  if (ageYears !== null && ageYears < 18) return 'child';
  if (ageYears !== null && ageYears >= 60 && (care === 'compromised' || care === 'veryCompromised')) return care;
  return 'adult';
}

export function classifyGlucose(value: number, moment: GlucoseMoment, mode: DiabetesMode | undefined, group: TargetGroup):
  { key: GlucoseKey; sev: Sev | null; range: readonly [number, number] | null } {
  if (value < GLUCOSE.hypo.level2) return { key: 'hypo2', sev: 4, range: null };
  if (value < GLUCOSE.hypo.level1) return { key: 'hypo1', sev: 3, range: null };
  if (mode === 'treatment') {
    const range = GLUCOSE.targets[group][moment];
    if (!range) return { key: 'none', sev: null, range: null };
    if (value < range[0]) return { key: 'belowTarget', sev: 'low', range };
    if (value > range[1]) return { key: 'aboveTarget', sev: 1, range }; // same words and colour as blood pressure above target
    return { key: 'inTarget', sev: 0, range };
  }
  if (moment !== 'fasting') return { key: 'none', sev: null, range: null };
  const r = GLUCOSE.fastingRef;
  if (value >= r.high) return { key: 'refHigh', sev: 2, range: null };
  if (value >= r.attention) return { key: 'refAttention', sev: 1, range: null };
  return { key: 'ref', sev: 0, range: null };
}

/** Share of readings between 70 and 180 mg/dL; not "time in range", which needs a continuous sensor. */
export function shareInRange(gs: Glucose[]): number | null {
  if (!gs.length) return null;
  const [lo, hi] = GLUCOSE.inRange;
  return Math.round((100 * gs.filter((g) => g.value >= lo && g.value <= hi).length) / gs.length);
}
