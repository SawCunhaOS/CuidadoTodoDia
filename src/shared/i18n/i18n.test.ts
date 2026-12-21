import { describe, expect, it } from 'vitest';
import { SCHEMES } from '@/shared/lib/clinical';
import { LANGS, loadLang, makeI18n, refLabel, schemeText, type Lang } from '.';
import { makeFormat } from './format';

describe('datas no formato de cada idioma', () => {
  const iso = '2026-12-11T21:05';
  it('pt-BR e es usam DD/MM/AAAA; en usa MM/DD/YYYY', () => {
    expect(makeFormat('pt-BR').date(iso)).toBe('11/12/2026');
    expect(makeFormat('es').date(iso)).toBe('11/12/2026');
    expect(makeFormat('en-US').date(iso)).toBe('12/11/2026');
  });
  it('hora: 24h em pt-BR, AM/PM em en', () => {
    expect(makeFormat('pt-BR').time('21:05')).toBe('21:05');
    expect(makeFormat('en-US').time('21:05')).toMatch(/^9:05\s?PM$/);
    expect(makeFormat('pt-BR').time('07:40')).toBe('07:40');
  });
});

describe('datas e horas digitadas', () => {
  const pt = makeFormat('pt-BR'), en = makeFormat('en-US'), es = makeFormat('es');
  it('lê a data na ordem do idioma', () => {
    expect(pt.parseDate('11/12/2026')).toBe('2026-12-11');
    expect(es.parseDate('11/12/2026')).toBe('2026-12-11');
    expect(en.parseDate('12/11/2026')).toBe('2026-12-11');
    expect(pt.parseDate('1/2/1958')).toBe('1958-02-01');
    expect(pt.parseDate('11122026')).toBe('2026-12-11');
  });
  it('recusa datas incompletas ou inexistentes', () => {
    for (const x of ['', '11/12', '31/02/2026', '11/12/26', '32/01/2026', 'abc']) expect(pt.parseDate(x)).toBe('');
    expect(en.parseDate('13/01/2026')).toBe('');
  });
  it('lê a hora em 24h e em AM/PM', () => {
    expect(pt.parseTime('07:40')).toBe('07:40');
    expect(pt.parseTime('0740')).toBe('07:40');
    expect(pt.parseTime('740')).toBe('07:40');
    expect(pt.parseTime('14h30')).toBe('14:30');
    expect(en.parseTime('7:40 PM')).toBe('19:40');
    expect(en.parseTime('12:05 am')).toBe('00:05');
    expect(en.parseTime('7 pm')).toBe('19:00');
    for (const x of ['', '24:00', '7:60', '13:00 PM', '7']) expect(pt.parseTime(x)).toBe('');
  });
});

describe('números digitados', () => {
  const pt = makeFormat('pt-BR'), en = makeFormat('en-US'), es = makeFormat('es');
  it('entende o milhar e a vírgula de cada idioma', () => {
    expect([pt.parseNumber('1.000'), pt.parseNumber('9.999'), pt.parseNumber('1.000,5'), pt.parseNumber('0,5'), pt.parseNumber('0.5'), pt.parseNumber(' 72,4 ')]).toEqual([1000, 9999, 1000.5, 0.5, 0.5, 72.4]);
    expect([es.parseNumber('1.000'), en.parseNumber('1,000'), en.parseNumber('0.5'), en.parseNumber('1,000.25')]).toEqual([1000, 1000, 0.5, 1000.25]);
  });
  it('recusa o que é ambíguo, vazio ou não é número', () => {
    expect([pt.parseNumber('1,000'), en.parseNumber('1.000'), pt.parseNumber(''), pt.parseNumber('-3'), pt.parseNumber('1e3'), pt.parseNumber('1.00.0')].every(Number.isNaN)).toBe(true);
  });
});

describe('dicionários', () => {
  it('cada idioma traduz todas as faixas e classificações', async () => {
    const langs = await Promise.all((Object.keys(LANGS) as Lang[]).map(loadLang));
    for (const { t } of langs.map(makeI18n)) {
      for (const sc of Object.values(SCHEMES)) {
        expect(schemeText(t, sc).name).not.toBe('');
        for (const c of sc.classes) expect(t.classes[c.key]).toBeTruthy();
        for (const r of sc.refs) expect(refLabel(t, r)).toMatch(/\d/);
      }
    }
  });
});
