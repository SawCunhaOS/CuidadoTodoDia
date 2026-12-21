import { describe, expect, it } from 'vitest';
import { cleanProfile } from '@/shared/lib/readings';
import { backupDue } from './backupStatus';

const profile = (n: number, first = '2026-10-01') => cleanProfile({
  id: 'p', name: 'Maria', records: Array.from({ length: n }, (_, i) => ({ dt: `${i ? '2026-12-01' : first}T08:00`, sys: 120, dia: 80 })),
})!;
const today = '2026-12-21';

describe('lembrete de backup', () => {
  it('só com 10 registros e mais de 30 dias desde o último', () => {
    expect(backupDue(profile(9), null, null, today)).toBeNull();
    expect(backupDue(profile(10), '2026-11-11', null, today)).toEqual({ days: 40 });
    expect(backupDue(profile(10), '2026-11-21', null, today)).toBeNull();
    expect(backupDue(profile(10), '2026-11-20', null, today)).toEqual({ days: 31 });
  });
  it('sem nenhum backup, conta do primeiro registro', () => {
    expect(backupDue(profile(10), null, null, today)).toEqual({ days: null });
    expect(backupDue(profile(10, '2026-12-01'), null, null, today)).toBeNull();
  });
  it('"Agora não" vale por 7 dias', () => {
    expect(backupDue(profile(10), null, '2026-12-15', today)).toBeNull();
    expect(backupDue(profile(10), null, '2026-12-14', today)).toEqual({ days: null });
  });
});
