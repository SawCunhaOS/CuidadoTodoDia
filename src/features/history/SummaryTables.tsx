import { useI18n } from '@/shared/i18n';
import { byFeeling, byTurno, dash, type Reading } from '@/shared/lib/readings';

/** Averages per shift and per feeling (sorted by systolic, highest first) to surface triggers. */
export function SummaryTables({ rows }: { rows: Reading[] }) {
  const { t } = useI18n();
  const feel = byFeeling(rows), c = t.history.cols;
  return (
    <div className="split">
      <div>
        <h2>{t.history.byShift}</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>{c.shift}</th><th>{c.pa}</th><th>{c.bpm}</th><th>{c.count}</th></tr></thead>
            <tbody>{byTurno(rows).map((x) => <tr key={x.k}><td>{t.turnos[x.k]}</td><td>{x.n ? `${x.sys}/${x.dia}` : '–'}</td><td>{dash(x.bpm)}</td><td>{x.n}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
      <div>
        <h2>{t.history.byFeeling}</h2>
        <div className="table-wrap">
          {feel.length ? (
            <table>
              <thead><tr><th>{c.feeling}</th><th>{c.pa}</th><th>{c.bpm}</th><th>{c.count}</th></tr></thead>
              <tbody>{feel.map((x) => <tr key={x.k}><td>{t.feelings[x.k]}</td><td>{x.sys}/{x.dia}</td><td>{dash(x.bpm)}</td><td>{x.n}</td></tr>)}</tbody>
            </table>
          ) : <p className="muted">{t.history.feelEmpty}</p>}
        </div>
      </div>
    </div>
  );
}
