import { CategoryScale, Chart, LinearScale, LineController, LineElement, PointElement, Tooltip, type ChartConfiguration } from 'chart.js';
import type { Scheme } from './clinical';
import { refLabel, type I18n } from '@/shared/i18n';
import { bucketAverages, bucketValues, chartUnit, type Reading } from './readings';

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip);
export { Chart };

export interface Palette { sys: string; dia: string; bpm: string; ref: string; muted: string; rule: string; font: string }
export type ChartKind = 'pa' | 'bpm';

const cssVar = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const tokenPalette = (): Palette => ({
  sys: cssVar('--chart-sys'), dia: cssVar('--chart-dia'), bpm: cssVar('--chart-bpm'), ref: cssVar('--chart-ref'),
  muted: cssVar('--color-muted'), rule: cssVar('--color-rule'), font: 'Instrument Sans',
});

/** Long periods plot weekly or monthly averages (chartUnit): thousands of points are neither readable nor fast. */
const labelsOf = (rs: { dt: string }[], unit: ReturnType<typeof chartUnit>, f: I18n['f']) => rs.map((r) => (unit === 'month' ? f.monthYear(r.dt) : unit === 'week' ? f.date(r.dt) : f.dayMonth(r.dt)));
const line = (data: (number | null)[], label: string, color: string) => ({ label, data, borderColor: color, backgroundColor: color, borderWidth: 2, pointRadius: data.length > 40 ? 0 : 3, tension: 0.25, spanGaps: true });

function config(labels: string[], datasets: ChartConfiguration<'line'>['data']['datasets'], pal: Palette): ChartConfiguration<'line'> {
  return {
    type: 'line', data: { labels, datasets },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      plugins: { tooltip: { mode: 'index', intersect: false } },
      scales: {
        x: { ticks: { color: pal.muted, maxRotation: 0, autoSkipPadding: 16, font: { family: pal.font } }, grid: { display: false }, border: { color: pal.rule } },
        y: { ticks: { color: pal.muted, font: { family: pal.font } }, grid: { color: pal.rule }, border: { display: false } },
      },
    },
  };
}

export function chartConfig(rows: Reading[], sc: Scheme, kind: ChartKind, pal: Palette, { t, f }: I18n): ChartConfiguration<'line'> {
  const unit = chartUnit(rows), rs = unit === 'reading' ? rows : bucketAverages(rows, unit);
  const flat = (v: number, label: string) => ({ label, data: rs.map(() => v), borderColor: pal.ref, borderWidth: 1, borderDash: [5, 4], pointRadius: 0, fill: false });
  const datasets = kind === 'pa'
    ? [line(rs.map((r) => r.sys), t.history.charts.sys, pal.sys), line(rs.map((r) => r.dia), t.history.charts.dia, pal.dia), ...sc.refs.map((r) => flat(r.v, refLabel(t, r)))]
    : [line(rs.map((r) => r.bpm), t.history.cols.bpm, pal.bpm), flat(sc.bpm[0], `${t.refLine.min} ${sc.bpm[0]}`), flat(sc.bpm[1], `${t.refLine.maxShort} ${sc.bpm[1]}`)];
  return config(labelsOf(rs, unit, f), datasets, pal);
}

/** One value over time (glucose, weight), with no reference band: what applies depends on the moment or on the person. */
export function valueChartConfig(points: { dt: string; value: number }[], label: string, pal: Palette, { f }: I18n): ChartConfiguration<'line'> {
  const unit = chartUnit(points), ps = unit === 'reading' ? points : bucketValues(points, unit);
  return config(labelsOf(ps, unit, f), [line(ps.map((p) => p.value), label, pal.sys)], pal);
}
