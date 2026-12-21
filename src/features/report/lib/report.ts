import { medLabel, medSchedule, periodAdherence } from '@/features/meds/lib/schedule';
import { bmiOf, classifyBmi, classifyWhtr, whtrOf } from '@/shared/lib/anthro';
import { ageOf, classifyPA, localISO, schemeFor, turnoOf } from '@/shared/lib/clinical';
import { classifyGlucose, shareInRange, targetGroup } from '@/shared/lib/glucose';
import { ageText, schemeText, type I18n } from '@/shared/i18n';
import { detailLabels } from '@/shared/i18n/labels';
import { openQuestions } from '@/shared/lib/visits';
import { dash, inReferenceShare, periodStart, seriesText, stats, type Profile, type Reading } from '@/shared/lib/readings';

/** Above this many entries in one table, the report lists only the summary (the CSV always carries everything). */
export const REPORT_ROW_LIMIT = 2000;

export interface ReportTable { title?: string; head: string[]; rows: string[][]; cut?: boolean }
export interface ReportSection { id: 'bp' | 'glucose' | 'weight' | 'meds' | 'questions'; title: string; kpis: [string, string][]; notes: string[]; tables: ReportTable[]; /** a numbered list */ items?: string[]; empty?: string }
export interface Report { title: string; meta: [string, string][]; sections: ReportSection[]; footer: string; cutNote: string }

const table = (head: string[], rows: string[][], title?: string): ReportTable =>
  rows.length > REPORT_ROW_LIMIT ? { title, head, rows: [], cut: true } : { title, head, rows };

/**
 * The report's content, once: the Report page and its PDF both draw this, so they always say the same thing.
 * `bp` is the period's blood-pressure readings (filtered by the caller); everything else is taken from the profile by period.
 */
export function buildReport(p: Profile, bp: Reading[], periodo: string, i18n: I18n, now: Date, opt: { /** more lines in the header */ extra?: [string, string][]; /** false leaves the person's questions out */ questions?: boolean } = {}): Report {
  const { t, f } = i18n, R = t.report, min = periodStart(periodo, now) ?? '';
  const age = ageOf(p.birth), years = age?.years ?? null, sc = schemeFor(age), period = t.history.period(periodo);

  const meta: [string, string][] = [
    [R.person, p.name],
    [R.age, age ? `${ageText(t, age)} (${f.date(p.birth)})` : R.none],
    [R.heightLabel, p.heightCm ? `${p.heightCm} cm` : R.none],
    [R.periodLabel, bp.length ? `${period} · ${R.range(f.date(bp[0].dt), f.date(bp[bp.length - 1].dt))}` : period],
    [R.generatedLabel, f.dateTime(localISO(now))],
    ...(opt.extra ?? []),
    [R.rules, R.rulesText(schemeText(t, sc).name)],
  ];

  // blood pressure
  const s = stats(bp), cols = t.records.cols;
  const bpSec: ReportSection = { id: 'bp', title: R.bp, kpis: [], notes: [], tables: [], empty: bp.length ? undefined : R.emptyBp };
  if (bp.length) {
    const inRef = years === null || years >= 13 ? inReferenceShare(bp, sc) : null, irregular = bp.filter((r) => r.irregular).length;
    bpSec.kpis = [
      [R.kpiAvg, `${s.sys}/${s.dia} mmHg`], [R.kpiCls, t.classes[classifyPA(sc, s.sys!, s.dia!).key]], [R.kpiMap, `${s.pam} mmHg`],
      [cols.bpm, s.bpm ? `${s.bpm} BPM` : '–'], [R.kpiN, String(s.n)], ...(inRef !== null ? [[R.kpiInRef, `${inRef}%`] as [string, string]] : []),
    ];
    if (years === null || years >= 18) bpSec.notes.push(t.ref.homeNote);
    if (irregular) bpSec.notes.push(`${t.irregular.count(irregular)} ${t.irregular.note}`);
    bpSec.tables.push(table([cols.dt, t.history.cols.shift, cols.pa, cols.cls, cols.bpm, cols.details], bp.slice().reverse().map((r) => {
      const d = detailLabels(t, r);
      return [f.dateTime(r.dt), t.turnos[turnoOf(r.dt)], r.series ? `${r.sys}/${r.dia} (${t.records.avgOf(r.series.length, seriesText(r))})` : `${r.sys}/${r.dia}`,
        t.classes[classifyPA(sc, r.sys, r.dia).key], r.irregular ? `${dash(r.bpm)} ${t.irregular.short}` : String(dash(r.bpm)),
        [d.arm, d.pos, d.med, d.feelings, r.note].filter(Boolean).join(' · ') || '–'];
    })));
  }

  // glucose
  const G = t.glucose, gs = (p.glucose ?? []).filter((g) => g.dt >= min);
  const gSec: ReportSection = { id: 'glucose', title: G.history, kpis: [], notes: [], tables: [], empty: gs.length ? undefined : G.empty };
  if (gs.length) {
    const group = targetGroup(years, p.elderlyCare), pct = shareInRange(gs);
    gSec.kpis = [[R.kpiGluMean, `${Math.round(gs.reduce((a, g) => a + g.value, 0) / gs.length)} mg/dL`], [R.kpiN, String(gs.length)],
      ...(pct !== null ? [[R.kpiGluRange, `${pct}%`] as [string, string]] : [])];
    gSec.notes.push(p.diabetesMode === 'treatment' ? G.source : `${G.monitoringNote} ${G.capillaryNote}`);
    gSec.tables.push(table([G.cols.dt, G.cols.value, G.cols.moment, G.cols.cls, G.cols.notes], [...gs].reverse().map((g) => {
      const c = classifyGlucose(g.value, g.moment, p.diabetesMode, group);
      return [f.dateTime(g.dt), `${g.value} mg/dL`, G.momentsShort[g.moment], c.sev !== null ? G.cls[c.key] : '–', [...g.tags.map((x) => G.tagLabels[x]), g.note].filter(Boolean).join(' · ') || '–'];
    })));
  }

  // weight and BMI
  const A = t.anthro, as = (p.anthro ?? []).filter((a) => a.dt >= min);
  const aSec: ReportSection = { id: 'weight', title: A.history, kpis: [], notes: [], tables: [], empty: as.length ? undefined : A.empty };
  if (as.length) {
    const last = as[as.length - 1], bmi = bmiOf(last.weightKg, last.heightCm), c = classifyBmi(bmi, years), diff = Math.round((last.weightKg - as[0].weightKg) * 10) / 10;
    aSec.kpis = [[R.kpiLastWeight, `${f.number(last.weightKg)} kg`], [R.kpiBmi, `${f.number(bmi)}${c ? ` · ${A.cls[c.key]}` : ''}`],
      ...(as.length > 1 ? [[R.kpiWeightChange, `${diff > 0 ? '+' : diff < 0 ? '−' : ''}${f.number(Math.abs(diff))} kg`] as [string, string]] : [])];
    aSec.notes.push(`${years !== null && years < 20 ? A.under20 : `${A.scheme[years !== null && years >= 60 ? 'elderly' : 'adult']}. ${A.note}`} ${A.source}`);
    aSec.tables.push(table([A.cols.dt, A.cols.weight, A.cols.bmi, A.cols.cls, A.cols.waist], [...as].reverse().map((a) => {
      const b = bmiOf(a.weightKg, a.heightCm), k = classifyBmi(b, years), r = a.waistCm ? whtrOf(a.waistCm, a.heightCm) : null;
      return [f.date(a.dt), `${f.number(a.weightKg)} kg`, f.number(b), k ? A.cls[k.key] : '–', r !== null ? `${f.number(r)} (${A.whtrCls[classifyWhtr(r).key]})` : '–'];
    })));
  }

  // medicines
  const meds = p.meds ?? [], logs = (p.medLogs ?? []).filter((l) => l.date >= min.slice(0, 10)), H = t.history;
  const mSec: ReportSection = { id: 'meds', title: R.medsSection, kpis: [], notes: [], tables: [], empty: meds.length || logs.length ? undefined : R.noMeds };
  const a = periodAdherence(p, periodo, now);
  if (a) { mSec.kpis = [[R.kpiAdherence, `${a.pct}%`], [R.kpiDoses, `${a.taken} / ${a.expected}`]]; mSec.notes.push(t.doses.adherenceNote); }
  if (meds.length) mSec.tables.push(table([t.meds.name, t.meds.times, t.meds.instructions],
    meds.map((m) => [medLabel(m), medSchedule(m, i18n), m.instructions.map((k) => t.meds.instr[k]).join(', ') || '–']), R.medsList));
  if (logs.length) mSec.tables.push(table([H.medCols.dt, H.medCols.time, H.medCols.med, H.medCols.status],
    [...logs].reverse().map((l) => [f.date(l.date), f.time(l.time || l.at.slice(11, 16)), l.medName, H.medStatus[l.status] + (l.reason ? ` · ${t.doses.reasons[l.reason]}` : '')]), R.dosesList));
  else if (meds.length) mSec.notes.push(R.emptyDoses);

  // what the person wants to ask, only while open (a shared link has none)
  const items = opt.questions === false ? [] : openQuestions(p.questions).map((q) => q.text);
  const qSec: ReportSection[] = items.length ? [{ id: 'questions', title: R.questions, kpis: [], notes: [], tables: [], items }] : [];

  return { title: R.page, meta, sections: [bpSec, gSec, aSec, mSec, ...qSec], footer: R.footer, cutNote: R.noFullList };
}
