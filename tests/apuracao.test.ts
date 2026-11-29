import { describe, expect, it } from 'vitest';
import { type Jogada, type ResultadoVaza, apurarVaza, resultadoDaMao } from '../src/dominio/apuracao.js';
import type { Posicao } from '../src/dominio/mesa.js';
import { c } from './auxiliares.js';

const vira = c('7o'); // manilhas: Q

function jogadas(...lista: [Posicao, string, boolean?][]): Jogada[] {
  return lista.map(([posicao, carta, coberta]) => ({ posicao, carta: c(carta), coberta: coberta ?? false }));
}

describe('UC-S02 — apuração da vaza', () => {
  it('a maior carta vence e quem a jogou abre a próxima', () => {
    const r = apurarVaza(jogadas(['sul', '4p'], ['leste', '3o'], ['norte', 'Kp'], ['oeste', '5c']), vira);
    expect(r.resultado).toBe('eles');
    expect(r.proximoAbridor).toBe('leste');
  });

  it('manilha vence o 3', () => {
    const r = apurarVaza(jogadas(['sul', 'Qo'], ['leste', '3p'], ['norte', '3c'], ['oeste', '2p']), vira);
    expect(r.resultado).toBe('nos');
    expect(r.proximoAbridor).toBe('sul');
  });

  it('maiores da mesma dupla: vence a dupla e abre quem jogou primeiro', () => {
    const r = apurarVaza(jogadas(['leste', '4p'], ['norte', '3o'], ['oeste', 'Kp'], ['sul', '3c']), vira);
    expect(r.resultado).toBe('nos');
    expect(r.proximoAbridor).toBe('norte');
  });

  it('maiores de duplas diferentes: canga, abre quem jogou primeiro uma delas', () => {
    const r = apurarVaza(jogadas(['sul', '4p'], ['leste', '3o'], ['norte', '3c'], ['oeste', 'Kp']), vira);
    expect(r.resultado).toBe('empate');
    expect(r.proximoAbridor).toBe('leste');
  });

  it('carta coberta é ignorada na comparação', () => {
    const r = apurarVaza(jogadas(['sul', 'Qp', true], ['leste', '4o'], ['norte', '5p'], ['oeste', '6c']), vira);
    expect(r.resultado).toBe('eles');
    expect(r.proximoAbridor).toBe('oeste');
  });

  it('quatro cartas cobertas empatam e recomeça quem abriu', () => {
    const r = apurarVaza(
      jogadas(['norte', '4p', true], ['oeste', '3o', true], ['sul', 'Kp', true], ['leste', '5c', true]),
      vira,
    );
    expect(r.resultado).toBe('empate');
    expect(r.proximoAbridor).toBe('norte');
  });
});

describe('UC-S02 — tabela de resultado da mão', () => {
  const casos: [ResultadoVaza[], ResultadoVaza | null][] = [
    [['nos'], null],
    [['nos', 'nos'], 'nos'],
    [['nos', 'empate'], 'nos'],
    [['empate', 'eles'], 'eles'],
    [['nos', 'eles'], null],
    [['nos', 'eles', 'nos'], 'nos'],
    [['nos', 'eles', 'eles'], 'eles'],
    [['nos', 'eles', 'empate'], 'nos'],
    [['eles', 'nos', 'empate'], 'eles'],
    [['empate', 'empate'], null],
    [['empate', 'empate', 'nos'], 'nos'],
    [['empate', 'empate', 'empate'], 'empate'],
  ];
  it.each(casos)('%j → %s', (vazas, esperado) => {
    expect(resultadoDaMao(vazas)).toBe(esperado);
  });
});
