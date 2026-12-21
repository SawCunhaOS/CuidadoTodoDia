import { describe, expect, it } from 'vitest';
import { cleanMedLogs, cleanMeds, dosesOn, nextDose } from './meds';

describe('medicamentos', () => {
  it('só nome, dose e horários viram uso diário ativo', () => {
    const [m] = cleanMeds([{ name: ' Losartana ', dose: '50 mg', times: ['20:00', '08:00', '25:00', 'x'] }]);
    expect(m).toMatchObject({ name: 'Losartana', dose: '50 mg', times: ['08:00', '20:00'], freq: 'daily', active: true, days: [] });
    expect(cleanMeds([{ name: '' }, 'lixo'])).toEqual([]);
    expect(cleanMeds(null)).toEqual([]);
  });
  it('valida frequência, dias, datas, forma e instruções', () => {
    const [m] = cleanMeds([{ name: 'A', freq: 'weekdays', days: [5, 1, 1, 9], times: ['08:00'], start: '2026-12-01', end: '2026-11-01', form: 'tablet', instructions: ['fasting', 'x'], purpose: 'bp' }]);
    expect(m).toMatchObject({ freq: 'weekdays', days: [1, 5], start: '2026-12-01', form: 'tablet', instructions: ['fasting'], purpose: 'bp' });
    expect(m.end).toBeUndefined();
    expect(cleanMeds([{ name: 'B', freq: 'weekdays', days: [] }])[0].freq).toBe('daily');
    expect(cleanMeds([{ name: 'C', freq: 'sos', times: ['08:00'] }])[0].times).toEqual([]);
  });
  it('doses do dia: dias da semana, período, pausa e SOS', () => {
    const [d, w, t, s, off] = cleanMeds([
      { name: 'D', times: ['08:00', '20:00'] },
      { name: 'W', freq: 'weekdays', days: [1, 3, 5], times: ['09:00'] },
      { name: 'T', times: ['12:00'], start: '2026-12-10', end: '2026-12-16' },
      { name: 'S', freq: 'sos' },
      { name: 'O', times: ['07:00'], active: false },
    ]);
    expect(dosesOn(d, '2026-12-12')).toEqual(['08:00', '20:00']);
    expect(dosesOn(w, '2026-12-14')).toEqual(['09:00']); // segunda-feira
    expect(dosesOn(w, '2026-12-13')).toEqual([]); // domingo
    expect(dosesOn(t, '2026-12-16')).toEqual(['12:00']);
    expect(dosesOn(t, '2026-12-17')).toEqual([]);
    expect(dosesOn(t, '2026-12-09')).toEqual([]);
    expect(dosesOn(s, '2026-12-12')).toEqual([]);
    expect(dosesOn(off, '2026-12-12')).toEqual([]);
  });
});

describe('adesão', async () => {
  const { adherence, cleanMedLogs, logId } = await import('./meds');
  const [d, w] = cleanMeds([{ id: 'd', name: 'D', times: ['08:00', '20:00'] }, { id: 'w', name: 'W', freq: 'weekdays', days: [1], times: ['09:00'] }]);
  it('valida os registros de dose', () => {
    const logs = cleanMedLogs([
      { medId: 'd', date: '2026-12-14', time: '08:00', status: 'taken', at: '2026-12-14T08:05' },
      { medId: 'd', date: '2026-12-14', time: '', status: 'taken', at: '2026-12-14T08:05' },
      { medId: 'd', date: '2026-12-14', time: '20:00', status: 'skipped', reason: 'forgot', at: '2026-12-14T23:00' },
      { medId: 's', date: '2026-12-14', time: '', status: 'extra', at: '2026-12-14T15:00' },
    ]);
    expect(logs).toHaveLength(3);
    expect(logs[0].id).toBe(logId('d', '2026-12-14', '08:00'));
    expect(logs.map((l) => l.status)).toEqual(['taken', 'extra', 'skipped']);
    expect(logs[2].reason).toBe('forgot');
  });
  it('taxa = tomadas / previstas no período', () => {
    const logs = cleanMedLogs([
      { medId: 'd', date: '2026-12-14', time: '08:00', status: 'taken', at: '2026-12-14T08:05' },
      { medId: 'd', date: '2026-12-14', time: '20:00', status: 'skipped', at: '2026-12-14T23:00' },
      { medId: 'w', date: '2026-12-14', time: '09:00', status: 'taken', at: '2026-12-14T09:01' },
      { medId: 'd', date: '2026-12-15', time: '08:00', status: 'taken', at: '2026-12-15T08:00' },
    ]);
    // 14 (segunda): 3 previstas; 15 (terça): 2 previstas
    expect(adherence([d, w], logs, '2026-12-14', '2026-12-15')).toEqual({ expected: 5, taken: 3, skipped: 1, extra: 0, pct: 60 });
    expect(adherence([], logs, '2026-12-14', '2026-12-15').pct).toBeNull();
  });
});

describe('adesão no dia de hoje', async () => {
  const { adherence } = await import('./meds');
  it('doses que ainda não chegaram não contam', () => {
    const [d] = cleanMeds([{ id: 'd', name: 'D', times: ['08:00', '20:00'] }]);
    expect(adherence([d], [], '2026-12-14', '2026-12-14', '10:00').expected).toBe(1);
    expect(adherence([d], [], '2026-12-14', '2026-12-14').expected).toBe(2);
  });
});

describe('próxima dose', () => {
  const [m] = cleanMeds([{ id: 'a', name: 'Losartana', times: ['08:00', '20:00'] }]);
  it('pega o próximo horário sem registro e conta os minutos', () => {
    const n = nextDose([m], [], new Date(2026, 11, 12, 17, 45))!;
    expect([n.time, n.days, n.minutes]).toEqual(['20:00', 0, 135]);
  });
  it('dose já registrada é pulada; depois da última do dia, vai para amanhã', () => {
    const logs = cleanMedLogs([{ medId: 'a', medName: 'Losartana', date: '2026-12-12', time: '20:00', status: 'taken', at: '2026-12-12T20:01' }]);
    const n = nextDose([m], logs, new Date(2026, 11, 12, 19, 0))!;
    expect([n.date, n.time, n.days, n.minutes]).toEqual(['2026-12-13', '08:00', 1, 780]);
  });
  it('sem remédio com horário, nada', () => {
    expect(nextDose(cleanMeds([{ name: 'Dipirona', freq: 'sos' }]), [], new Date(2026, 11, 12, 9, 0))).toBeNull();
  });
});
