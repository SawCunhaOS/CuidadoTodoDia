import { useState } from 'react';
import { SheetDialog } from '@/app/SheetDialog';
import { sheetItem } from '@/app/sheet';
import { useStore } from '@/app/store';
import { useSheet } from '@/app/useSheet';
import { glue } from '@/features/meds/lib/schedule';
import { CalendarButton } from '@/features/reminders/CalendarButton';
import { localISO } from '@/shared/lib/clinical';
import { EXPIRES_SOON, MAX_PRESCRIPTIONS, byExpiry, daysValid, expiresOn, reminderDay, type Prescription } from '@/shared/lib/prescriptions';
import { focusSoon } from '@/shared/lib/focus';
import { useI18n } from '@/shared/i18n';
import { Badge } from '@/shared/ui/Badge';
import { Icon } from '@/shared/ui/Icon';
import { PrescriptionForm } from './PrescriptionForm';

const RENEW = 'renovar-';

/** The person's prescriptions, the first to expire on top, each with its last day and what can be done about it. */
export function Prescriptions() {
  const { profile, now, changeProfile, say } = useStore();
  const { t, f } = useI18n(), X = t.rx;
  const { sheet, open } = useSheet();
  const [names, setNames] = useState(false);
  const list = byExpiry(profile.prescriptions ?? []), today = localISO(now).slice(0, 10);
  const item = sheetItem(sheet, 'receita'), renew = !!item?.startsWith(RENEW), id = renew ? item!.slice(RENEW.length) : item, from = list.find((r) => r.id === id) ?? null;
  const covered = (r: Prescription) => (profile.meds ?? []).filter((m) => r.medIds.includes(m.id)).map((m) => [m.name, m.strength].filter(Boolean).join(', ')); // plain: it also names the calendar file's event
  const status = (r: Prescription) => {
    const left = daysValid(r, today);
    if (left < 0) return <Badge sev={3}>{X.expired(f.date(expiresOn(r)))}</Badge>;
    return left <= EXPIRES_SOON ? <Badge sev={1}>{X.soon(left)}</Badge> : <span>{X.until(f.date(expiresOn(r)), left)}</span>;
  };
  const remindable = list.some((r) => reminderDay(r, today));

  return (
    <section className="care" aria-labelledby="rxTitle">
      <h2 id="rxTitle" tabIndex={-1}>{X.title}</h2>
      {list.length ? (
        <ul className="care__list">
          {list.map((r) => {
            const day = reminderDay(r, today), meds = covered(r);
            return (
              <li key={r.id}>
                <h3>{meds.length ? glue(meds.join(' · ')) : X.of(f.date(r.issued))}</h3>
                <p className="care__status">{status(r)}</p>
                {meds.length > 0 && <p className="help">{X.of(f.date(r.issued))}</p>}
                {r.note && <p className="help">{r.note}</p>}
                <div className="actions">
                  <button className="btn" type="button" aria-haspopup="dialog" onClick={() => open(`receita=${RENEW}${r.id}`)}>{X.renew}</button>
                  {day && <CalendarButton label={X.agenda} file={`cuidado-todo-dia-receita-${day}.ics`}
                    event={{ uid: `${profile.id}-receita-${r.id}@cuidadotododia`, start: day, time: '09:00', title: names && meds.length ? `${X.agendaTitle}: ${meds.join('; ')}` : X.agendaTitle, description: X.agendaBody }} />}
                  <span className="links">
                    <button className="btn btn--text" type="button" aria-haspopup="dialog" onClick={() => open(`receita=${r.id}`)}>{X.edit}</button>
                    <button className="btn btn--text" type="button" onClick={() => { if (confirm(X.confirmDel)) { changeProfile((p) => ({ ...p, prescriptions: p.prescriptions?.filter((x) => x.id !== r.id) })); say({ text: X.removed }); focusSoon('rxTitle'); } }}>{X.del}</button>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="help">{X.empty}</p>}
      {remindable && <label className="check small"><input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} />{X.agendaDetail}</label>}
      {list.length < MAX_PRESCRIPTIONS && <button className="btn care__add" type="button" aria-haspopup="dialog" onClick={() => open('receita=nova')}><Icon name="plus" />{X.add}</button>}
      <SheetDialog open={item === 'nova' || !!from} labelledBy="sheetTitle" returnTo="rxTitle">
        {(close) => <PrescriptionForm from={from} renew={renew} onSaved={(text) => { say({ text }); close({ saved: true }); }} onCancel={close} />}
      </SheetDialog>
    </section>
  );
}
