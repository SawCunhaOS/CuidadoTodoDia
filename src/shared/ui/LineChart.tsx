import { useEffect, useRef } from 'react';
import type { ChartConfiguration } from 'chart.js';
import { Chart, tokenPalette, type Palette } from '@/shared/lib/chart';
import { useI18n, type I18n } from '@/shared/i18n';

/** `config` is memoised by the caller; `mode` and the language are dependencies so colours and labels follow a switch. */
interface Props { config: (pal: Palette, i18n: I18n) => ChartConfiguration<'line'>; mode: string; label: string }

export function LineChart({ config, mode, label }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { t, f, lang } = useI18n();
  useEffect(() => {
    const ch = new Chart(ref.current!, config(tokenPalette(), { t, f, lang }));
    return () => ch.destroy();
  }, [config, mode, t, f, lang]);
  return <canvas ref={ref} role="img" aria-label={label} />;
}
