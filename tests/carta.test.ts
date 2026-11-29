import { describe, expect, it } from 'vitest';
import { criarBaralho } from '../src/dominio/baralho.js';
import { forca, valorManilha } from '../src/dominio/carta.js';
import { c } from './auxiliares.js';

describe('UC-I02 — baralho, ordem de força e manilhas', () => {
  it('usa 40 cartas sem 8, 9, 10 e curingas', () => {
    const baralho = criarBaralho();
    expect(baralho).toHaveLength(40);
    expect(baralho.some((carta) => ['8', '9', '10'].includes(carta.valor))).toBe(false);
  });

  it('manilha é o valor logo acima da vira', () => {
    expect(valorManilha(c('4o'))).toBe('5');
    expect(valorManilha(c('7o'))).toBe('Q');
    expect(valorManilha(c('Qo'))).toBe('J');
    expect(valorManilha(c('Ko'))).toBe('A');
    expect(valorManilha(c('2o'))).toBe('3');
  });

  it('se a vira for 3, as manilhas são os 4', () => {
    expect(valorManilha(c('3c'))).toBe('4');
  });

  it('ordem comum 3 > 2 > A > K > J > Q > 7 > 6 > 5 > 4', () => {
    const vira = c('Jo'); // manilha K, fora da comparação abaixo
    const ordem = ['4p', '5p', '6p', '7p', 'Qp', 'Jp', 'Ap', '2p', '3p'].map((x) => forca(c(x), vira));
    expect([...ordem].sort((a, b) => a - b)).toEqual(ordem);
  });

  it('o naipe não desempata cartas comuns', () => {
    const vira = c('4o');
    expect(forca(c('3p'), vira)).toBe(forca(c('3o'), vira));
  });

  it('qualquer manilha supera uma carta comum, e entre manilhas Paus > Copas > Espadas > Ouros', () => {
    const vira = c('3e'); // manilhas: 4
    expect(forca(c('4o'), vira)).toBeGreaterThan(forca(c('3p'), vira));
    expect(forca(c('4p'), vira)).toBeGreaterThan(forca(c('4c'), vira));
    expect(forca(c('4c'), vira)).toBeGreaterThan(forca(c('4e'), vira));
    expect(forca(c('4e'), vira)).toBeGreaterThan(forca(c('4o'), vira));
  });
});
