import { useState, type SubmitEvent } from 'react';
import { useStore } from '@/app/store';
import { ForWhom } from '@/features/profiles/ForWhom';
import { localISO } from '@/shared/lib/clinical';
import { field } from '@/shared/lib/form';
import { uid } from '@/shared/lib/readings';
import { cleanVisits, type Visit } from '@/shared/lib/visits';
import { useI18n } from '@/shared/i18n';
import { DateField, TimeField } from '@/shared/ui/DateField';
import { Icon } from '@/shared/ui/Icon';

/** An appointment: day and hour, and optionally with whom and where. */
export function VisitForm({ visit, onSaved, onCancel }: { visit: Visit | null; onSaved: (message: string) => void; onCancel: () => void }) {
  const { changeProfile } = useStore();
  const { t, f } = useI18n(), V = t.visits;
  const [bad, setBad] = useState<string | null>(null);

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget), date = field(fd, 'date'), time = field(fd, 'time');
    if (!date || !time) { const id = date ? 'viTime' : 'viDate'; setBad(id); document.getElementById(id)?.focus(); return; }
    const next = { id: visit?.id ?? uid(), dt: `${date}T${time}`, who: field(fd, 'who'), place: field(fd, 'place') };
    changeProfile((p) => ({ ...p, visits: cleanVisits([...(p.visits ?? []).filter((v) => v.id !== next.id), next]) }));
    onSaved((next.dt < localISO(new Date()) ? V.savedPast : V.saved)(f.dateTime(next.dt)));
  }
  return (
    <form className="entry" onSubmit={submit} noValidate aria-labelledby="sheetTitle">
      <div className="entry__head"><h2 id="sheetTitle" tabIndex={-1}>{visit ? V.editTitle : V.add}</h2><ForWhom /></div>
      <div className="when__fields">
        <div className="field"><label htmlFor="viDate">{V.date}</label><DateField id="viDate" name="date" defaultValue={visit?.dt.slice(0, 10)} error={bad === 'viDate' ? V.errDate : undefined} /></div>
        <div className="field"><label htmlFor="viTime">{V.time}</label><TimeField id="viTime" name="time" defaultValue={visit?.dt.slice(11, 16)} error={bad === 'viTime' ? V.errDate : undefined} /></div>
      </div>
      <div className="field"><label htmlFor="viWho">{V.who}</label><input type="text" id="viWho" name="who" maxLength={60} autoComplete="off" placeholder={V.whoPlaceholder} defaultValue={visit?.who} /></div>
      <div className="field"><label htmlFor="viPlace">{V.place}</label><input type="text" id="viPlace" name="place" maxLength={80} autoComplete="off" defaultValue={visit?.place} /></div>
      <div className="form-actions">
        <button className="btn btn--primary" type="submit"><Icon name="check" />{V.save}</button>
        <button className="btn" type="button" onClick={onCancel}>{t.measure.cancel}</button>
      </div>
    </form>
  );
}
