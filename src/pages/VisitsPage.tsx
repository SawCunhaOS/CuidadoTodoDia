import { useState } from 'react';
import { ReportTabs } from '@/app/ReportTabs';
import { SheetDialog } from '@/app/SheetDialog';
import { sheetItem } from '@/app/sheet';
import { useStore } from '@/app/store';
import { useSheet } from '@/app/useSheet';
import { CalendarButton } from '@/features/reminders/CalendarButton';
import { Questions } from '@/features/visits/Questions';
import { VisitForm } from '@/features/visits/VisitForm';
import { localISO } from '@/shared/lib/clinical';
import { focusSoon } from '@/shared/lib/focus';
import { nextVisit, type Visit } from '@/shared/lib/visits';
import { useI18n } from '@/shared/i18n';
import { Fold } from '@/shared/ui/Fold';
import { Icon } from '@/shared/ui/Icon';

/** Appointments and what to ask at them, one person at a time. */
export function VisitsPage() {
  const { profile } = useStore();
  return <Visits key={profile.id} />;
}

function Visits() {
  const { profile, now, changeProfile, say } = useStore();
  const { t, f } = useI18n(), V = t.visits;
  const { sheet, open } = useSheet();
  const [detail, setDetail] = useState(false);
  const nowISO = localISO(now), all = profile.visits ?? [], next = nextVisit(all, nowISO);
  const others = all.filter((v) => v.dt >= nowISO && v !== next), past = all.filter((v) => v.dt < nowISO).reverse();
  const item = sheetItem(sheet, 'consulta'), editing = all.find((v) => v.id === item) ?? null;
  const when = (v: Visit) => t.todo.dayAt(f.longDay(new Date(v.dt)), f.time(v.dt.slice(11, 16)));
  const edit = (v: Visit) => <button className="btn btn--text" type="button" aria-haspopup="dialog" onClick={() => open(`consulta=${v.id}`)}>{V.edit}</button>;
  const remove = (v: Visit) => (
    <button className="btn btn--text" type="button" onClick={() => {
      if (!confirm(V.confirmDel)) return;
      changeProfile((p) => ({ ...p, visits: p.visits?.filter((x) => x.id !== v.id) }));
      say({ text: V.removed });
      focusSoon('pageTitle');
    }}>{V.del}</button>
  );
  const row = (v: Visit, year = false) => (
    <li key={v.id}>
      <p className="care__text">{v.who || V.noWho}</p>
      <p className="help">{[year ? f.dateTime(v.dt) : when(v), v.place].filter(Boolean).join(' · ')}</p>
      <div className="actions"><span className="links">{edit(v)}{remove(v)}</span></div>
    </li>
  );
  return (
    <div className="visits-page">
      <ReportTabs />
      <h1 id="pageTitle" tabIndex={-1}>{V.title}</h1>
      <section className="care" aria-label={V.next}>
        {next ? (
          <div className="next-visit">
            <h2>{V.next}</h2>
            <p className="next-visit__who">{next.who || V.noWho}</p>
            <p>{when(next)}</p>
            {next.place && <p>{next.place}</p>}
            <div className="actions">
              <CalendarButton label={V.agenda} file={`cuidado-todo-dia-consulta-${next.dt.slice(0, 10)}.ics`}
                event={{ uid: `${profile.id}-consulta-${next.id}@cuidadotododia`, start: next.dt.slice(0, 10), time: next.dt.slice(11, 16), alarm: '-P1D',
                  title: detail && next.who ? `${V.agendaTitle}: ${next.who}` : V.agendaTitle, description: [detail && next.place, V.agendaBody].filter(Boolean).join('\n') }} />
              <span className="links">{edit(next)}{remove(next)}</span>
            </div>
            {(next.who || next.place) && <label className="check small"><input type="checkbox" checked={detail} onChange={(e) => setDetail(e.target.checked)} />{V.agendaDetail}</label>}
          </div>
        ) : <p className="help">{V.none}</p>}
        <button className={next ? 'btn care__add' : 'btn btn--primary care__add'} type="button" aria-haspopup="dialog" onClick={() => open('consulta=nova')}><Icon name="plus" />{V.add}</button>
        {others.length > 0 && <><h2>{V.others}</h2><ul className="care__list">{others.map((v) => row(v))}</ul></>}
        {past.length > 0 && <Fold id="pastVisits" label={V.past(past.length)}><ul className="care__list">{past.map((v) => row(v, true))}</ul></Fold>}
      </section>
      <Questions />
      <SheetDialog open={item === 'nova' || !!editing} labelledBy="sheetTitle">
        {(close) => <VisitForm visit={editing} onSaved={(text) => { say({ text }); close({ saved: true }); }} onCancel={close} />}
      </SheetDialog>
    </div>
  );
}
