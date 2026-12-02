import { describe, expect, it } from 'vitest';

import { erroDaDataDeInteracao, limitesDaDataDeInteracao } from '@/paginas/Cadastro';

const HOJE = new Date(2026, 11, 2);

describe('limitesDaDataDeInteracao', () => {
  it('cobre 15 anos pro passado e 3 pro futuro, a partir de hoje', () => {
    const { min, max } = limitesDaDataDeInteracao(HOJE);
    expect(min).toBe('2011-01-01');
    expect(max).toBe('2029-12-31');
  });
});

describe('erroDaDataDeInteracao', () => {
  it('acusa um ano obviamente digitado errado, pra frente e pra tras', () => {
    // O caso real de produção, 02/12/2026: um dígito a mais em "2026".
    expect(erroDaDataDeInteracao('2926-11-25', HOJE)).toMatch(/muito no futuro/);
    expect(erroDaDataDeInteracao('1926-11-25', HOJE)).toMatch(/muito antiga/);
  });

  it('mostra a data em dd/mm/aaaa, não o formato cru do input', () => {
    expect(erroDaDataDeInteracao('2926-11-25', HOJE)).toContain('25/11/2926');
    expect(erroDaDataDeInteracao('2926-11-25', HOJE)).not.toContain('2926-11-25');
  });

  it('nao acusa data dentro da janela, nem campo vazio', () => {
    expect(erroDaDataDeInteracao('2026-12-02', HOJE)).toBeNull();
    expect(erroDaDataDeInteracao('2015-01-01', HOJE)).toBeNull();
    expect(erroDaDataDeInteracao('2028-01-01', HOJE)).toBeNull();
    expect(erroDaDataDeInteracao('', HOJE)).toBeNull();
  });
});
