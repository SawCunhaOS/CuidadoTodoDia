import { describe, expect, it } from 'vitest';
import { fold, googleLink, icsText, rrule } from './ics';

describe('calendário .ics (RFC 5545)', () => {
  const ics = icsText([{ uid: 'p-manha@cuidadotododia', title: 'Medir a pressão; manhã', description: 'Sente-se 5 min,\nbraço apoiado', time: '08:00', start: '2026-12-12', count: 6 }], new Date('2026-12-12T10:00:00Z'));

  it('evento diário com alarme, CRLF e texto escapado', () => {
    expect(ics).toMatch(/^BEGIN:VCALENDAR\r\n/);
    expect(ics).toContain('DTSTART:20261212T080000\r\n');
    expect(ics).toContain('RRULE:FREQ=DAILY;COUNT=6\r\n');
    expect(ics).toContain('SUMMARY:Medir a pressão\\; manhã\r\n');
    expect(ics).toContain('DESCRIPTION:Sente-se 5 min\\,\\nbraço apoiado\r\n');
    expect(ics).toContain('DTSTAMP:20261212T100000Z');
    expect(ics).toContain('BEGIN:VALARM\r\nACTION:DISPLAY');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('dobra linhas em 75 octetos sem partir acentos', () => {
    const long = 'DESCRIPTION:' + 'ação '.repeat(40);
    const parts = fold(long).split('\r\n ');
    const enc = new TextEncoder();
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(enc.encode(p).length).toBeLessThanOrEqual(75);
    expect(parts.join('')).toBe(long);
  });
});

describe('recorrência e Google Agenda', () => {
  const base = { uid: 'u', title: 'Hora do remédio', description: 'x', time: '08:00', start: '2026-12-14' };
  it('dias da semana e data final', () => {
    expect(rrule(base)).toBe('RRULE:FREQ=DAILY');
    expect(rrule({ ...base, byDay: [1, 3, 5], until: '2026-12-31' })).toBe('RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR;UNTIL=20261231T235959');
  });
  it('link de modelo do Google Agenda com datas locais e recorrência', () => {
    const u = new URL(googleLink({ ...base, time: '23:55' }));
    expect(u.host).toBe('calendar.google.com');
    expect(u.searchParams.get('dates')).toBe('20261214T235500/20261215T000500');
    expect(u.searchParams.get('recur')).toBe('RRULE:FREQ=DAILY');
    expect(u.searchParams.get('text')).toBe('Hora do remédio');
  });
});

describe('evento único e os diários de sempre', () => {
  const now = new Date('2026-12-21T18:10:00Z');
  it('os eventos diários saem idênticos aos da versão 1.3.0', () => {
    expect(icsText([
      { uid: 'p1-manha@cuidadotododia', time: '08:00', start: '2026-12-21', title: 'Medir a pressão (manhã)', description: 'Sente-se.\nRespire, espere' },
      { uid: 'p1-m1-2000@cuidadotododia', time: '20:00', start: '2026-12-21', byDay: [1, 3], until: '2027-01-10', title: 'Hora do remédio', description: 'Tome como está na sua receita.' },
    ], now).split('\r\n')).toEqual([
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Cuidado Todo Dia//PT-BR',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:p1-manha@cuidadotododia',
      'DTSTAMP:20261221T181000Z',
      'DTSTART:20261221T080000',
      'DURATION:PT10M',
      'RRULE:FREQ=DAILY',
      'SUMMARY:Medir a pressão (manhã)',
      'DESCRIPTION:Sente-se.\\nRespire\\, espere',
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Medir a pressão (manhã)',
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:p1-m1-2000@cuidadotododia',
      'DTSTAMP:20261221T181000Z',
      'DTSTART:20261221T200000',
      'DURATION:PT10M',
      'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;UNTIL=20270110T235959',
      'SUMMARY:Hora do remédio',
      'DESCRIPTION:Tome como está na sua receita.',
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:Hora do remédio',
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ]);
  });
  it('consulta: uma vez só, com aviso um dia antes', () => {
    const e = { uid: 'p1-consulta-v1@cuidadotododia', time: '14:30', start: '2026-12-24', title: 'Consulta', description: '', once: true, alarm: '-P1D' } as const;
    const ics = icsText([e], now);
    expect(ics).not.toContain('RRULE');
    expect(ics).toContain('DTSTART:20261224T143000\r\n');
    expect(ics).toContain('TRIGGER:-P1D\r\n');
    expect(new URL(googleLink(e)).searchParams.has('recur')).toBe(false);
  });
});
