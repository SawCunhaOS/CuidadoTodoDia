import { describe, expect, it, vi } from 'vitest';
import { backupBlob, parseBackup } from '@/features/exports/lib/backup';
import { parseShare, shareURL } from '@/features/exports/lib/share';
import { buildReport } from '@/features/report/lib/report';
import { makeI18n } from '@/shared/i18n';
import { byExpiry, cleanPrescriptions, daysValid, expiresOn, reminderDay } from './prescriptions';
import { cleanProfile } from './readings';
import { withoutMed } from './stock';
import { cleanQuestions, cleanVisits, nextVisit, openQuestions, visitSoon } from './visits';

const full = () => cleanProfile({
  id: 'p', name: 'Maria', birth: '1958-03-10', records: [{ id: 'r', dt: '2026-12-20T08:00', sys: 120, dia: 80 }],
  meds: [{ id: 'a', name: 'Losartana', times: ['08:00'], stock: { qty: 12, perDose: 0.5, warnDays: 5 } }],
  medLogs: [{ medId: 'a', medName: 'Losartana', date: '2026-12-20', time: '08:00', status: 'taken', at: '2026-12-20T08:01', used: 0.5 }],
  prescriptions: [{ id: 'x', issued: '2026-12-21', validDays: 180, medIds: ['a', 'sumiu'], note: 'Farmácia' }],
  visits: [{ id: 'v', dt: '2026-12-24T14:30', who: 'Dra. Ana', place: 'UBS' }],
  questions: [{ id: 'q1', text: 'Posso tomar café?', createdAt: '2026-12-20T10:00', answer: '' }, { id: 'q2', text: 'Antiga', createdAt: '2026-12-01T10:00', answer: 'Sim', doneAt: '2026-12-02T09:00' }],
})!;

describe('receitas', () => {
  it('vale até o dia data + validade, inclusive, virando mês e ano', () => {
    const r = { issued: '2026-12-21', validDays: 180 };
    expect([expiresOn(r), daysValid(r, '2026-12-21'), daysValid(r, '2027-06-19'), daysValid(r, '2027-06-20')]).toEqual(['2027-06-19', 180, 0, -1]);
    expect(expiresOn({ issued: '2028-02-28', validDays: 1 })).toBe('2028-02-29');
    expect(expiresOn({ issued: '2026-12-31', validDays: 30 })).toBe('2027-01-30');
  });
  it('não escorrega um dia em fuso com horário de verão', () => {
    const tz = process.env.TZ;
    for (const zone of ['America/New_York', 'Pacific/Auckland', 'America/Sao_Paulo', 'UTC']) {
      process.env.TZ = zone;
      expect([zone, expiresOn({ issued: '2026-03-01', validDays: 30 }), daysValid({ issued: '2026-03-01', validDays: 30 }, '2026-03-02')]).toEqual([zone, '2026-03-31', 29]);
    }
    if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz;
  });
  it('o aviso na agenda é 15 dias antes, e só se ainda não passou', () => {
    expect(reminderDay({ issued: '2026-12-21', validDays: 180 }, '2026-12-21')).toBe('2027-06-04');
    expect(reminderDay({ issued: '2026-12-01', validDays: 30 }, '2026-12-21')).toBeNull();
  });
  it('limpa datas falsas, validade fora do limite e remédio que não existe', () => {
    const ok = { issued: '2026-12-21', validDays: 30, medIds: ['a', 'z', 3] };
    expect(cleanPrescriptions([ok, { ...ok, issued: '2026-02-31' }, { ...ok, validDays: 0 }, { ...ok, validDays: 731 }, { ...ok, validDays: 1.5 }, 'x', null], ['a']).map((r) => r.medIds)).toEqual([['a']]);
    expect(cleanPrescriptions(Array.from({ length: 40 }, () => ok), ['a'])).toHaveLength(30);
    expect(byExpiry(cleanPrescriptions([{ ...ok, id: '1', validDays: 180 }, { ...ok, id: '2' }], [])).map((r) => r.id)).toEqual(['2', '1']);
  });
  it('remédio removido sai da receita', () => { expect(withoutMed(full(), 'a').prescriptions?.[0].medIds).toEqual([]); });
});

describe('consultas e perguntas', () => {
  const vs = cleanVisits([{ dt: '2027-01-10T09:00' }, { dt: '2026-12-24T14:30', who: 'Dra. Ana' }, { dt: '2026-12-01T10:00' }, { dt: '2026-13-01T10:00' }, { dt: '2026-12-24' }, 7]);
  it('a próxima é a mais perto que ainda não passou', () => {
    expect(vs).toHaveLength(3);
    expect(nextVisit(vs, '2026-12-21T15:10')?.who).toBe('Dra. Ana');
    expect(nextVisit(vs, '2026-12-24T14:31')?.dt).toBe('2027-01-10T09:00');
    expect(nextVisit(vs, '2027-02-01T00:00')).toBeNull();
  });
  it('aparece em Hoje a partir de 7 dias antes', () => {
    expect([visitSoon(vs, '2026-12-16T23:00'), visitSoon(vs, '2026-12-17T00:01')?.who]).toEqual([null, 'Dra. Ana']);
  });
  it('limita texto e quantidade e recusa pergunta vazia', () => {
    const q = { text: 'a'.repeat(900), createdAt: '2026-12-20T10:00', answer: 5 };
    expect(cleanQuestions([q])[0].text).toHaveLength(500);
    expect(cleanQuestions([{ ...q, text: '  ' }, { ...q, createdAt: 'ontem' }, {}])).toEqual([]);
    expect(cleanQuestions(Array.from({ length: 300 }, () => q))).toHaveLength(200);
  });
});

describe('o que sai do aparelho', () => {
  it('backup vai e volta com estoque, receitas, consultas e perguntas', async () => {
    const p = full();
    expect(parseBackup(await backupBlob(p).text(), 'x')).toEqual(p);
  });
  it('perfil antigo abre sem nenhum campo novo', () => {
    const old = cleanProfile({ id: 'o', name: 'Antigo', records: [], meds: [{ id: 'a', name: 'X', times: ['08:00'] }] })!;
    for (const k of ['prescriptions', 'visits', 'questions']) expect(old).not.toHaveProperty(k);
    expect(old.meds?.[0]).not.toHaveProperty('stock');
  });
  it('o link de leitura não leva nada disso, nem com os medicamentos marcados', async () => {
    vi.stubGlobal('location', { origin: 'https://x', pathname: '/' });
    const p = full(), { url } = await shareURL(p, p.records, 'all', true, new Date('2026-12-21T12:00:00'));
    const shared = parseShare(url.slice(url.indexOf('#')))!, json = JSON.stringify(shared);
    expect(shared.meds?.[0].name).toBe('Losartana');
    for (const x of ['stock', 'used', 'prescriptions', 'visits', 'questions', 'café', 'Dra. Ana', 'Farmácia']) expect(json).not.toContain(x);
    vi.unstubAllGlobals();
  });
  it('o relatório traz só as perguntas abertas, por último, e pode ficar sem elas', () => {
    const p = full(), i18n = makeI18n('pt-BR'), now = new Date('2026-12-21T12:00:00');
    expect(buildReport(p, p.records, '30', i18n, now).sections.at(-1)).toMatchObject({ id: 'questions', items: ['Posso tomar café?'] });
    expect(buildReport(p, p.records, '30', i18n, now, { questions: false }).sections.map((s) => s.id)).toEqual(['bp', 'glucose', 'weight', 'meds']);
    expect(openQuestions(p.questions)).toHaveLength(1);
  });
});
