import { useCallback, type CSSProperties } from 'react';
import { useStore } from '@/app/store';
import { refLegend, useI18n, type I18n } from '@/shared/i18n';
import { chartConfig, valueChartConfig, type Palette } from '@/shared/lib/chart';
import { chartUnit, type Reading } from '@/shared/lib/readings';
import { LineChart } from '@/shared/ui/LineChart';

const swatch = (v: string) => ({ '--sw': `var(${v})` }) as CSSProperties;

/* Two charts instead of one with two y-axes, each with its age references. */

export function PressureChart({ rows }: { rows: Reading[] }) {
  const { scheme, mode } = useStore();
  const { t } = useI18n(), C = t.history.charts, note = C.bucket[chartUnit(rows)];
  const config = useCallback((pal: Palette, i18n: I18n) => chartConfig(rows, scheme, 'pa', pal, i18n), [rows, scheme]);
  return (
    <figure className="chart">
      <h2>{C.pa}</h2>
      <div className="chart__box"><LineChart config={config} mode={mode} label={C.paAria} /></div>
      <div className="legend">
        <span style={swatch('--chart-sys')}>{C.sys}</span>
        <span style={swatch('--chart-dia')}>{C.dia}</span>
        <span className="dash" style={swatch('--chart-ref')}>{C.ref(refLegend(t, scheme.refs))}</span>
      </div>
      {note && <p className="help">{note}</p>}
    </figure>
  );
}

export function BpmChart({ rows }: { rows: Reading[] }) {
  const { scheme, mode } = useStore();
  const { t } = useI18n(), C = t.history.charts;
  const config = useCallback((pal: Palette, i18n: I18n) => chartConfig(rows, scheme, 'bpm', pal, i18n), [rows, scheme]);
  return (
    <figure className="chart">
      <h2>{C.bpm}</h2>
      <div className="chart__box"><LineChart config={config} mode={mode} label={C.bpmAria} /></div>
      <div className="legend">
        <span style={swatch('--chart-bpm')}>{t.history.cols.bpm}</span>
        <span className="dash" style={swatch('--chart-ref')}>{C.resting(scheme.bpm[0], scheme.bpm[1])}</span>
      </div>
    </figure>
  );
}

/** One value over time (glucose, weight); `points` is memoised by the caller, oldest first. A single point draws nothing. */
export function ValueChart({ points, title }: { points: { dt: string; value: number }[]; title: string }) {
  const { mode } = useStore();
  const { t } = useI18n(), C = t.history.charts, note = C.bucket[chartUnit(points)];
  const config = useCallback((pal: Palette, i18n: I18n) => valueChartConfig(points, title, pal, i18n), [points, title]);
  if (points.length < 2) return null;
  return (
    <figure className="chart">
      <h2>{title}</h2>
      <div className="chart__box"><LineChart config={config} mode={mode} label={C.valueAria(title)} /></div>
      {note && <p className="help">{note}</p>}
    </figure>
  );
}
