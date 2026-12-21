import { describe, expect, it } from 'vitest';
import { readSheet, withSheet } from './sheet';

describe('folha na URL', () => {
  it('lê a folha aberta e ignora valor desconhecido', () => {
    expect(readSheet('?registrar=pressao')).toBe('registrar=pressao');
    expect(readSheet('?periodo=90&painel=ajustes')).toBe('painel=ajustes');
    expect(readSheet('?remedio=m1')).toBe('remedio=m1');
    for (const x of ['', '?registrar=xyz', '?painel=', '?tipo=pressao', '?d=registrar']) expect(readSheet(x)).toBeNull();
  });
  it('abre e fecha sem perder os filtros, uma folha por vez', () => {
    expect(withSheet('?periodo=90', 'registrar=peso')).toBe('?periodo=90&registrar=peso');
    expect(withSheet('?periodo=90&registrar=peso', 'painel=perfis')).toBe('?periodo=90&painel=perfis');
    expect(withSheet('?periodo=90&painel=perfis', null)).toBe('?periodo=90');
    expect(withSheet('?registrar=peso', null)).toBe('');
    expect(readSheet(withSheet('', 'remedio=a=b&c'))).toBe('remedio=a=b&c');
  });
});
