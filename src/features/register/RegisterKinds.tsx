import { useNavigate } from 'react-router';
import { useStore } from '@/app/store';
import type { RegisterKind } from '@/app/sheet';
import { useSheet } from '@/app/useSheet';
import { localISO } from '@/shared/lib/clinical';
import { dayDoses, missedDoses } from '@/shared/lib/day';
import { useI18n } from '@/shared/i18n';
import { Icon, type IconName } from '@/shared/ui/Icon';

/** The four kinds of entry, each with its last value: tiles in the Register sheet, a list beside Today on desktop. */
export function RegisterKinds() {
  const { profile, now } = useStore();
  const { t, f } = useI18n(), R = t.register;
  const { sheet, open } = useSheet();
  const navigate = useNavigate();
  const nowISO = localISO(now), today = nowISO.slice(0, 10);
  const when = (dt: string) => (dt.slice(0, 10) === today ? f.time(dt.slice(11, 16)) : f.date(dt));
  const newest = <T extends { dt: string }>(list: T[] = []) => list.reduce<T | undefined>((a, b) => (a && a.dt > b.dt ? a : b), undefined);

  const bp = newest(profile.records), glu = newest(profile.glucose), kg = newest(profile.anthro);
  const hasMeds = !!profile.meds?.some((m) => m.active);
  const missed = missedDoses(dayDoses(profile.meds ?? [], profile.medLogs ?? [], nowISO), nowISO).length;
  const kinds: { kind: RegisterKind; icon: IconName; title: string; sub: string }[] = [
    { kind: 'pressao', icon: 'heart', title: t.today.kinds.bp, sub: bp ? R.last(`${bp.sys}/${bp.dia}`, when(bp.dt)) : t.today.noRecord },
    { kind: 'glicemia', icon: 'drop', title: t.today.kinds.glucose, sub: glu ? R.last(String(glu.value), when(glu.dt)) : t.today.noRecord },
    { kind: 'peso', icon: 'scale', title: t.today.kinds.weight, sub: kg ? R.lastWeight(`${f.number(kg.weightKg)} kg`) : t.today.noRecord },
    { kind: 'remedio', icon: 'pill', title: t.today.kinds.dose, sub: !hasMeds ? t.meds.addNew : missed ? R.missed(missed) : t.doses.title },
  ];
  return (
    <div className="kinds">
      {kinds.map(({ kind, icon, title, sub }) => (
        <button key={kind} className="kinds__item" type="button" aria-haspopup="dialog"
          onClick={() => { if (kind === 'remedio' && !hasMeds) void navigate('/medicamentos?remedio=novo', { replace: !!sheet, state: { sheet: true } }); else open(`registrar=${kind}`); }}>
          <Icon name={icon} size={30} />
          <span className="kinds__text"><strong>{title}</strong><small>{sub}</small></span>
          <span className="kinds__plus"><Icon name="plus" /></span>
        </button>
      ))}
    </div>
  );
}
