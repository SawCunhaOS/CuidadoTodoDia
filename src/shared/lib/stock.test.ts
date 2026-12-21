import { describe, expect, it } from 'vitest';
import { cleanMeds, type Med, type MedLog } from './meds';
import { annulIn, cleanProfile, type Profile } from './readings';
import { signProfile, verifyProfile } from './signing';
import { addStock, cleanStock, daysLeft, lowStock, putDose, setStock, withoutMed } from './stock';

const person = (qty: number, perDose = 1, more: Partial<Med> = {}): Profile => ({
  id: 'p', name: 'Maria', birth: '', records: [], meds: cleanMeds([{ id: 'a', name: 'Losartana', times: ['08:00', '20:00'], stock: { qty, perDose, warnDays: 7 }, ...more }, { id: 'b', name: 'Sem conta', times: ['12:00'] }]),
});
const log = (time = '08:00', status: MedLog['status'] = 'taken', medId = 'a'): MedLog => ({ id: status === 'extra' ? 'x1' : `${medId}_2026-12-21_${time}`, medId, medName: 'Losartana', date: '2026-12-21', time: status === 'extra' ? '' : time, status, at: '2026-12-21T08:05' });
const qty = (p: Profile) => p.meds?.find((m) => m.id === 'a')?.stock?.qty;
const undo = (p: Profile, id = 'a_2026-12-21_08:00') => annulIn(p, 'medLog', id, 'desfeito', '2026-12-21T08:10');

describe('estoque: baixa e devolução', () => {
  it('tomada e dose extra baixam; pulada não; anular devolve o que baixou', () => {
    const a = putDose(person(12), log()), b = putDose(a, log('', 'extra')), c = putDose(b, log('20:00', 'skipped'));
    expect([qty(a), qty(b), qty(c)]).toEqual([11, 10, 10]);
    expect(c.medLogs?.map((l) => l.used)).toEqual([1, 1, undefined]);
    expect([qty(undo(c)), qty(undo(c, 'x1')), qty(undo(c, 'a_2026-12-21_20:00'))]).toEqual([11, 11, 10]);
  });
  it('meio comprimido, e nunca abaixo de zero', () => {
    let p = person(1.5, 0.5);
    p = putDose(p, log()); expect(qty(p)).toBe(1);
    const last = putDose(person(0.5), log());
    expect([qty(last), last.medLogs?.[0].used, qty(undo(last))]).toEqual([0, 0.5, 0.5]);
    const none = putDose(person(0), log());
    expect([qty(none), none.medLogs?.[0].used, qty(undo(none))]).toEqual([0, undefined, 0]);
    let tenth = person(1, 0.1);
    for (const id of ['1', '2', '3']) tenth = putDose(tenth, { ...log('', 'extra'), id });
    expect(qty(tenth)).toBe(0.7);
  });
  it('marcar de novo a mesma dose não baixa duas vezes; trocar por pulada devolve', () => {
    const p = putDose(putDose(person(12), log()), log());
    expect([qty(p), p.medLogs?.length]).toEqual([11, 1]);
    expect(qty(putDose(p, log('08:00', 'skipped')))).toBe(12);
  });
  it('remédio editado, sem contagem ou removido depois da dose', () => {
    const p = putDose(person(12), log());
    const edited = { ...p, meds: cleanMeds(p.meds!.map((m) => (m.id === 'a' ? { ...m, name: 'Outro nome' } : m))) };
    expect(qty(undo(edited))).toBe(12);
    const removed = undo(withoutMed(p, 'a'));
    expect([removed.meds?.length, removed.medLogs, removed.annulled?.length]).toEqual([1, [], 1]);
    expect(putDose(p, log('12:00', 'taken', 'b')).medLogs?.find((l) => l.medId === 'b')).not.toHaveProperty('used');
  });
  it('anular uma dose de antes da última contagem não soma nada; mudar só o aviso não é contar de novo', () => {
    const p = putDose(person(40), log()), counted = setStock(p, 'a', { qty: 10, perDose: 1, warnDays: 7 });
    expect(qty(undo(counted))).toBe(10);
    expect(qty(undo(putDose(counted, log('20:00')), 'a_2026-12-21_20:00'))).toBe(10);
    expect(qty(undo(setStock(p, 'a', { qty: 39, perDose: 1, warnDays: 3 })))).toBe(40);
    expect(setStock(p, 'a', undefined).meds?.[0]).not.toHaveProperty('stock');
    expect(setStock(p, 'a', undefined).meds?.[1].id).toBe('b');
  });
  it('comprei mais soma', () => { expect(qty(addStock(person(2.5), 'a', 30))).toBe(32.5); });
  it('`used` fica fora da assinatura: o código do registro é o mesmo com ou sem estoque', async () => {
    const at = '2026-12-21T08:06:00.000Z', plain = { ...person(0), meds: [] };
    const signed = async (p: Profile) => (await signProfile(p, at))(p);
    const withStock = await signed(putDose(person(12), log())), without = await signed(putDose(plain, log()));
    expect(withStock.medLogs?.[0].used).toBe(1);
    expect(withStock.medLogs?.[0].hash).toBe(without.medLogs?.[0].hash);
    const old = { ...without, medLogs: without.medLogs!.map((l) => ({ ...l, used: 1 })) };
    expect([...(await verifyProfile(old)).values()]).toEqual(['valid']);
  });
});

describe('estoque: dias restantes', () => {
  const [m] = person(12).meds!;
  it('conta as doses que ainda faltam, sem as de hoje já anotadas', () => {
    expect(daysLeft(m, [], '2026-12-21T07:00')).toBe(6);
    expect(daysLeft(m, [], '2026-12-21T15:10')).toBe(6);
    expect(daysLeft({ ...m, stock: { ...m.stock!, qty: 1 } }, [], '2026-12-21T07:00')).toBe(0);
    expect(daysLeft({ ...m, stock: { ...m.stock!, qty: 1 } }, [log()], '2026-12-21T07:00')).toBe(1);
  });
  it('dias da semana, virada do ano e tratamento que acaba antes', () => {
    const [w] = cleanMeds([{ id: 'w', name: 'W', freq: 'weekdays', days: [1], times: ['09:00'], stock: { qty: 2, perDose: 1 } }]);
    expect(daysLeft(w, [], '2026-12-21T07:00')).toBe(14); // 21/12 and 28/12 covered, 04/01 not
    expect(daysLeft({ ...m, end: '2026-12-23' }, [], '2026-12-21T07:00')).toBeNull();
    expect(daysLeft({ ...m, freq: 'sos', times: [] }, [], '2026-12-21T07:00')).toBeNull();
    expect(daysLeft({ ...m, active: false }, [], '2026-12-21T07:00')).toBeNull();
  });
  it('aviso: dentro do prazo escolhido, e sem estoque primeiro', () => {
    const [low, out, far] = cleanMeds([{ id: '1', name: 'A', times: ['08:00'], stock: { qty: 5, perDose: 1 } }, { id: '2', name: 'B', freq: 'sos', stock: { qty: 0.5, perDose: 1 } }, { id: '3', name: 'C', times: ['08:00'], stock: { qty: 8, perDose: 1, warnDays: 3 } }]);
    expect(lowStock([low, out, far], [], '2026-12-21T07:00').map((n) => [n.med.name, n.days])).toEqual([['B', null], ['A', 5]]);
  });
});

describe('estoque: dados não confiáveis', () => {
  it('quantidade e dose precisam fazer sentido', () => {
    expect(cleanStock({ qty: '12', perDose: 0.5 })).toEqual({ qty: 12, perDose: 0.5, warnDays: 7 });
    for (const x of [null, 3, { qty: -1, perDose: 1 }, { qty: 5, perDose: 0 }, { qty: 'x', perDose: 1 }, { qty: '', perDose: 1 }, { qty: Infinity, perDose: 1 }]) expect(cleanStock(x)).toBeUndefined();
    const p = cleanProfile({ records: [], medLogs: [{ ...log(), used: -4 }, { ...log('20:00'), used: 'x' }, { ...log('12:00', 'skipped'), used: 1 }] });
    expect(p?.medLogs?.every((l) => l.used === undefined)).toBe(true);
  });
});
