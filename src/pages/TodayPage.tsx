import { useMemo } from 'react';
import { useStore } from '@/app/store';
import { SiteNote } from '@/app/SiteNote';
import { WeightToday } from '@/features/anthro/WeightToday';
import { MrpaCard } from '@/features/mrpa/MrpaCard';
import { BirthBanner } from '@/features/profiles/BirthBanner';
import { RegisterKinds } from '@/features/register/RegisterKinds';
import { DayOrganiser } from '@/features/today/DayOrganiser';
import { ReferenceCard } from '@/features/today/ReferenceCard';
import { Todo } from '@/features/today/Todo';
import { localISO } from '@/shared/lib/clinical';
import { buildDay, dayDoses, missedDoses } from '@/shared/lib/day';
import { useI18n } from '@/shared/i18n';
import { Fold } from '@/shared/ui/Fold';

/** Daily use, one person at a time: changing person starts the page afresh, so nothing half filled moves to someone else. */
export function TodayPage() {
  const { profile } = useStore();
  return <Today key={profile.id} />;
}

/** What is left to do, then the day in one organiser; weight, reference and MRPA after it. */
function Today() {
  const { profile, state: { reminders }, now } = useStore();
  const { t, f } = useI18n(), T = t.today;
  const nowISO = localISO(now);
  const { shifts, missed } = useMemo(() => ({
    shifts: buildDay(profile, reminders, nowISO), missed: missedDoses(dayDoses(profile.meds ?? [], profile.medLogs ?? [], nowISO), nowISO),
  }), [profile, reminders, nowISO]);
  return (
    <div className="today">
      <header className="page-head today__head"><h1 id="pageTitle" tabIndex={-1}>{T.title}</h1><p>{f.longDay(now)}</p></header>
      <Todo missed={missed} />
      <div className="today__aside">
        <section className="register" aria-labelledby="registerTitle"><h2 id="registerTitle">{t.nav.register}</h2><RegisterKinds /></section>
        <WeightToday />
      </div>
      <div className="today__day">
        <DayOrganiser shifts={shifts} missed={missed} />
        <BirthBanner />
      </div>
      <Fold id="refMore" label={T.refMore}><div className="extras"><ReferenceCard /><MrpaCard /></div></Fold>
      <SiteNote />
    </div>
  );
}
