/**
 * Ferramentas de avaliação usadas pelos bots. Só usam o que o bot pode ver:
 * as próprias cartas, a vira e as cartas abertas na mesa.
 */
import { criarBaralho } from '../dominio/baralho.js';
import { type Carta, FORCA_MINIMA_MANILHA, forca, mesmaCarta } from '../dominio/carta.js';
import type { ContextoBot } from '../dominio/bot.js';
import { type Dupla, duplaDe } from '../dominio/mesa.js';

/** Peso de uma carta para decidir pedidos: manilhas valem muito, 3/2/A valem bem. */
export function pesoDaCarta(carta: Carta, vira: Carta): number {
  const f = forca(carta, vira);
  if (f >= FORCA_MINIMA_MANILHA) return 3 + (f - FORCA_MINIMA_MANILHA) * 0.5;
  if (f === 9) return 2.2; // 3
  if (f === 8) return 1.7; // 2
  if (f === 7) return 1.3; // A
  if (f >= 4) return 0.7; // Q, J, K
  return 0.2; // 4, 5, 6, 7
}

export function pesoDaMao(cartas: readonly Carta[], vira: Carta): number {
  return cartas.reduce((soma, c) => soma + pesoDaCarta(c, vira), 0);
}

/** Índices das cartas ordenados da mais fraca para a mais forte. */
export function indicesPorForca(cartas: readonly Carta[], vira: Carta): number[] {
  return cartas.map((_, i) => i).sort((a, b) => forca(cartas[a]!, vira) - forca(cartas[b]!, vira));
}

export interface SituacaoDaVaza {
  /** Maior força aberta na mesa, ou `null` se ainda não há carta aberta. */
  readonly maiorForca: number | null;
  /** Quem está levando a vaza neste momento. */
  readonly levando: Dupla | 'empate' | null;
  /** Quantas cartas ainda faltam depois da minha. */
  readonly faltamDepois: number;
}

export function situacaoDaVaza(ctx: ContextoBot): SituacaoDaVaza {
  const abertas = ctx.mesa.filter((j) => j.carta !== null);
  const faltamDepois = 3 - ctx.mesa.length;
  if (abertas.length === 0) return { maiorForca: null, levando: null, faltamDepois };
  const maiorForca = Math.max(...abertas.map((j) => forca(j.carta!, ctx.vira)));
  const duplas = new Set(abertas.filter((j) => forca(j.carta!, ctx.vira) === maiorForca).map((j) => duplaDe(j.posicao)));
  return { maiorForca, levando: duplas.size === 1 ? [...duplas][0]! : 'empate', faltamDepois };
}

/** Ajuste do peso conforme as vazas já disputadas nesta mão. */
export function bonusDasVazas(ctx: ContextoBot): number {
  let bonus = 0;
  for (const r of ctx.resultadosVazas) {
    if (r === ctx.dupla) bonus += 1.8;
    else if (r !== 'empate') bonus -= 1.8;
  }
  return bonus;
}

/** Cartas que o bot ainda não viu: fora da sua mão, da vira e das cartas abertas. */
export function cartasNaoVistas(ctx: ContextoBot): Carta[] {
  const conhecidas = [...ctx.cartas, ctx.vira, ...ctx.cartasVistas];
  return criarBaralho().filter((c) => !conhecidas.some((k) => mesmaCarta(c, k)));
}

/** Uma carta é garantida quando nenhuma carta ainda escondida consegue vencê-la. */
export function cartaGarantida(carta: Carta, ctx: ContextoBot): boolean {
  const f = forca(carta, ctx.vira);
  return cartasNaoVistas(ctx).every((c) => forca(c, ctx.vira) < f);
}

export function sorteio(ctx: ContextoBot, probabilidade: number): boolean {
  return ctx.aleatorio() < probabilidade;
}
