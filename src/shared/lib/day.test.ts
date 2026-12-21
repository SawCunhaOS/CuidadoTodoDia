import { describe, expect, it } from 'vitest';
import { asksWhen, buildDay, dayDoses, missedDoses, takenAt } from './day';
import { cleanMedLogs, cleanMeds } from './meds';
import { cleanProfile } from './readings';

const REM = { manha: '08:00', tarde: '14:00', noite: '20:00' };
const meds = cleanMeds([
  { id: 'a', name: 'Losartana', times: ['08:00', '20:00'] },
  { id: 'b', name: 'Antibiótico', times: ['02:00', '14:00'] },
]);
const ids = (now: string) => dayDoses(meds, [], now).map((d) => d.id);

describe('doses do dia por turno', () => {
  it('a dose da madrugada entra na noite que começou na véspera, com a chave da data do calendário', () => {
    const night = dayDoses(meds, [], '2026-12-22T01:00');
    expect(night.map((d) => d.id)).toEqual(['a_2026-12-21_08:00', 'b_2026-12-21_14:00', 'a_2026-12-21_20:00', 'b_2026-12-22_02:00']);
    expect(night.at(-1)).toMatchObject({ turno: 'noite', date: '2026-12-22', lastNight: false });
  });
  it('de manhã, as doses da noite passada continuam à mão, com a chave da data delas; ao meio-dia saem', () => {
    const day = dayDoses(meds, [], '2026-12-21T09:00');
    expect(ids('2026-12-21T11:59')).toEqual(['a_2026-12-20_20:00', 'b_2026-12-21_02:00', 'a_2026-12-21_08:00', 'b_2026-12-21_14:00', 'a_2026-12-21_20:00', 'b_2026-12-22_02:00']);
    expect(day.filter((d) => d.lastNight).map((d) => d.id)).toEqual(['a_2026-12-20_20:00', 'b_2026-12-21_02:00']);
    expect(dayDoses(meds, [], '2026-12-21T12:00').some((d) => d.lastNight)).toBe(false);
    expect(missedDoses(day, '2026-12-21T09:00').map((d) => d.id)).toEqual(['a_2026-12-20_20:00', 'b_2026-12-21_02:00', 'a_2026-12-21_08:00']);
  });
  it('sem registro = horário passado e sem dose anotada; pulada não conta', () => {
    const logs = cleanMedLogs([
      { medId: 'a', date: '2026-12-21', time: '08:00', status: 'taken', at: '2026-12-21T08:05' },
      { medId: 'b', date: '2026-12-21', time: '14:00', status: 'skipped', at: '2026-12-21T14:05' },
    ]);
    const now = '2026-12-21T20:30';
    expect(missedDoses(dayDoses(meds, logs, now), now).map((d) => d.id)).toEqual(['a_2026-12-21_20:00']);
  });
});

describe('montagem do dia', () => {
  const p = cleanProfile({
    id: 'p', name: 'Maria', meds,
    records: [{ id: 'r1', dt: '2026-12-21T08:33', sys: 121, dia: 84 }, { id: 'r2', dt: '2026-12-21T09:10', sys: 118, dia: 80 }, { id: 'r0', dt: '2026-12-20T14:00', sys: 140, dia: 90 }],
    glucose: [{ id: 'g', dt: '2026-12-21T07:10', value: 98, moment: 'fasting' }],
    medLogs: [{ id: 'x', medId: 's', medName: 'Dipirona', date: '2026-12-21', time: '', status: 'extra', at: '2026-12-21T10:20' }],
  })!;
  it('cada turno traz a medida mais recente, a contagem, as doses e a dose extra', () => {
    const [m, t, n] = buildDay(p, REM, '2026-12-21T15:10');
    expect([m.reading?.id, m.readings, m.glucose?.value, m.extras.length, m.past]).toEqual(['r2', 2, 98, 1, true]);
    expect([t.current, t.reading, t.reminder, t.doses.map((d) => d.time)]).toEqual([true, undefined, undefined, ['14:00']]);
    expect([n.reminder, n.doses.map((d) => d.time)]).toEqual(['20:00', ['20:00', '02:00']]);
  });
  it('à 1h ainda é a noite da véspera, e o lembrete das 20:00 já passou', () => {
    const [m, , n] = buildDay(p, REM, '2026-12-22T01:00');
    expect([m.reading?.id, n.current, n.reminder]).toEqual(['r2', true, undefined]);
  });
});

describe('hora da dose', () => {
  const noon = { date: '2026-12-21', time: '12:00' }, late = { date: '2026-12-21', time: '22:00' };
  it('até 30 min depois, ou antes do horário, grava agora; depois disso pergunta', () => {
    expect([asksWhen(noon, '2026-12-21T11:00'), asksWhen(noon, '2026-12-21T12:30'), asksWhen(noon, '2026-12-21T12:31')]).toEqual([false, false, true]);
    expect(asksWhen(late, '2026-12-22T00:10')).toBe(true);
  });
  it('a hora digitada cai no dia mais perto do horário e nunca no futuro', () => {
    expect(takenAt(noon, '12:40', '2026-12-21T15:10')).toBe('2026-12-21T12:40');
    expect(takenAt(noon, '16:00', '2026-12-21T15:10')).toBeNull();
    expect(takenAt(late, '00:30', '2026-12-22T01:00')).toBe('2026-12-22T00:30');
    expect(takenAt(late, '23:30', '2026-12-22T01:00')).toBe('2026-12-21T23:30');
    expect(takenAt(noon, '', '2026-12-21T15:10')).toBeNull();
  });
});
