import { useStore } from '@/app/store';
import { download } from '@/features/exports/lib/files';
import { useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';
import { icsText, type IcsEvent } from './lib/ics';

/** One event, once, as a calendar file. With more than one person on the device, the title says whose it is. */
export function CalendarButton({ event, file, label }: { event: Omit<IcsEvent, 'once'>; file: string; label: string }) {
  const { profile, state, say } = useStore();
  const { t } = useI18n();
  const title = state.profiles.length > 1 ? t.calendar.forWhom(profile.name, event.title) : event.title;
  return (
    <button className="btn" type="button" onClick={() => {
      download(file, new Blob([icsText([{ ...event, title, once: true }])], { type: 'text/calendar;charset=utf-8' }));
      say({ text: t.visits.agendaDone });
    }}><Icon name="calendar" />{label}</button>
  );
}
