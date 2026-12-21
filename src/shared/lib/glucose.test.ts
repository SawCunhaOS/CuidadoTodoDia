import { describe, expect, it } from 'vitest';
import { classifyGlucose, cleanGlucose, shareInRange, targetGroup } from './glucose';
import { SCHEMES, classifyPA } from './clinical';
import { adequateWeight, bmiOf, classifyBmi, classifyWhtr, cleanAnthro } from './anthro';

const k = (v: number, m: Parameters<typeof classifyGlucose>[1], mode?: 'monitoring' | 'treatment', g: Parameters<typeof classifyGlucose>[3] = 'adult') => classifyGlucose(v, m, mode, g).key;

describe('glicemia (SBD)', () => {
  it('hipoglicemia em qualquer perfil: nível 2 < 54, nível 1 de 54 a 69', () => {
    expect(k(53, 'random')).toBe('hypo2');
    expect(k(54, 'postMeal', 'treatment')).toBe('hypo1');
    expect(k(69, 'fasting')).toBe('hypo1');
    expect(k(70, 'fasting')).toBe('ref');
  });
  it('sem diagnóstico: só o jejum tem referência; pós-refeição não ganha rótulo', () => {
    expect(k(99, 'fasting')).toBe('ref');
    expect(k(100, 'fasting')).toBe('refAttention');
    expect(k(125, 'fasting')).toBe('refAttention');
    expect(k(126, 'fasting')).toBe('refHigh');
    expect(k(190, 'postMeal')).toBe('none');
    expect(k(250, 'random', 'monitoring')).toBe('none');
  });
  it('acima da meta tem a mesma gravidade (e cor) da pressão acima da meta', () => {
    expect(classifyGlucose(131, 'fasting', 'treatment', 'adult').sev).toBe(classifyPA(SCHEMES.idoso, 135, 78).sev);
  });
  it('em tratamento: metas por momento e por grupo', () => {
    expect(k(130, 'fasting', 'treatment')).toBe('inTarget');
    expect(k(131, 'fasting', 'treatment')).toBe('aboveTarget');
    expect(k(75, 'fasting', 'treatment')).toBe('belowTarget');
    expect(k(179, 'postMeal', 'treatment')).toBe('inTarget');
    expect(k(180, 'postMeal', 'treatment')).toBe('aboveTarget');
    expect(k(145, 'fasting', 'treatment', 'compromised')).toBe('inTarget');
    expect(k(190, 'bedtime', 'treatment', 'veryCompromised')).toBe('inTarget');
    expect(k(250, 'postMeal', 'treatment', 'veryCompromised')).toBe('none');
    expect(k(72, 'fasting', 'treatment', 'child')).toBe('inTarget');
  });
  it('grupo: criança abaixo de 18, idoso só pela escolha da pessoa', () => {
    expect(targetGroup(12)).toBe('child');
    expect(targetGroup(70)).toBe('adult');
    expect(targetGroup(70, 'compromised')).toBe('compromised');
    expect(targetGroup(50, 'veryCompromised')).toBe('adult');
    expect(targetGroup(null)).toBe('adult');
  });
  it('percentual entre 70 e 180 e validação de entrada', () => {
    const g = (value: number) => cleanGlucose({ dt: '2026-12-01T08:00', value, moment: 'fasting' })!;
    expect(shareInRange([g(70), g(180), g(181), g(60)])).toBe(50);
    expect(shareInRange([])).toBeNull();
    expect(cleanGlucose({ dt: '2026-12-01T08:00', value: 601, moment: 'fasting' })).toBeNull();
    expect(cleanGlucose({ dt: '2026-12-01T08:00', value: 90, moment: 'lanche' })).toBeNull();
    expect(cleanGlucose({ dt: '2026-12-01T08:00', value: 90, moment: 'random', tags: ['dizzy', 'x', 'dizzy'] })!.tags).toEqual(['dizzy']);
  });
});

describe('peso e IMC (SISVAN/MS)', () => {
  it('IMC com 1 casa e faixas do adulto', () => {
    expect(bmiOf(74.5, 170)).toBe(25.8);
    expect(classifyBmi(18.4, 30)!.key).toBe('low');
    expect(classifyBmi(18.5, 30)!.key).toBe('adequate');
    expect(classifyBmi(24.9, 30)!.key).toBe('adequate');
    expect(classifyBmi(25, 30)!.key).toBe('over');
    expect(classifyBmi(30, 30)!.key).toBe('ob1');
    expect(classifyBmi(35, 30)!.key).toBe('ob2');
    expect(classifyBmi(40, 59)!.key).toBe('ob3');
  });
  it('a partir de 60: <= 22 baixo peso, > 22 e < 27 adequado, >= 27 sobrepeso', () => {
    expect(classifyBmi(22, 60)!.key).toBe('low');
    expect(classifyBmi(22.1, 60)!.key).toBe('adequate');
    expect(classifyBmi(26.9, 75)!.key).toBe('adequate');
    expect(classifyBmi(27, 75)!.key).toBe('over');
    expect(classifyBmi(32, 75)!.scheme).toBe('elderly');
  });
  it('abaixo de 20 anos não classifica; sem idade usa adulto', () => {
    expect(classifyBmi(22, 19)).toBeNull();
    expect(classifyBmi(22, null)!.scheme).toBe('adult');
    expect(adequateWeight(170, 15)).toBeNull();
  });
  it('faixa de peso adequado e RCEst', () => {
    expect(adequateWeight(170, 30)).toEqual([53.5, 71.9]);
    expect(adequateWeight(170, 70)).toEqual([63.9, 77.7]);
    expect(classifyWhtr(0.49).key).toBe('ok');
    expect(classifyWhtr(0.5).key).toBe('increased');
    expect(classifyWhtr(0.6).key).toBe('high');
  });
  it('validação de entrada', () => {
    expect(cleanAnthro({ dt: '2026-12-01T08:00', weightKg: 74.56, heightCm: 170, waistCm: 10 })).toMatchObject({ weightKg: 74.6, heightCm: 170 });
    expect(cleanAnthro({ dt: '2026-12-01T08:00', weightKg: 74.5, heightCm: 1.7 })).toBeNull();
  });
});
