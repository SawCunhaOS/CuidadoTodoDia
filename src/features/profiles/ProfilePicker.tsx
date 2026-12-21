import { useStore } from '@/app/store';
import { useSheet } from '@/app/useSheet';
import { ageOf } from '@/shared/lib/clinical';
import { ageText, useI18n } from '@/shared/i18n';
import { Icon } from '@/shared/ui/Icon';

/** Who to see: one tap switches and closes. Names and dates are edited in the next sheet. */
export function ProfilePicker({ onDone }: { onDone: () => void }) {
  const { state, profile, now, selectProfile, say } = useStore();
  const { t } = useI18n(), P = t.profiles;
  const { open } = useSheet();
  const pick = (id: string) => { selectProfile(id); say(null); onDone(); };
  return (
    <>
      <h2 id="sheetTitle" tabIndex={-1}>{P.switchTitle}</h2>
      <div className="rows">
        {state.profiles.map((p) => {
          const age = ageOf(p.birth, now), on = p.id === profile.id;
          return (
            <button className="row row--profile" type="button" key={p.id} aria-current={on || undefined} onClick={() => pick(p.id)}>
              <span className="avatar" aria-hidden="true">{[...p.name.trim()][0]?.toUpperCase()}</span>
              <span className="row__main">{p.name}<small>{age ? ageText(t, age) : t.top.ageUnknown}</small></span>
              {on && <Icon name="check" size={22} />}
            </button>
          );
        })}
        <button className="row" type="button" onClick={() => open('painel=gerenciar')}><Icon name="users" /><span className="row__main">{P.manage}</span><Icon name="chevron" size={18} /></button>
      </div>
    </>
  );
}
