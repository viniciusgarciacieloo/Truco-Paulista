/**
 * Contrato entre a mesa e os jogadores automáticos (UC-S02, passo 3; UC-I01, passo 1).
 * O bot recebe apenas suas próprias cartas e as informações públicas da mesa.
 */
import type { Aleatorio } from './baralho.js';
import type { Carta } from './carta.js';
import type { ResultadoVaza } from './apuracao.js';
import type { Dupla, Posicao } from './mesa.js';

export type Nivel = 'novato' | 'pistoleiro' | 'xerife';
export const NIVEIS: readonly Nivel[] = ['novato', 'pistoleiro', 'xerife'];

export type TipoMao = 'comum' | 'onze' | 'ferro';
export type Resposta = 'aceitar' | 'correr' | 'aumentar';
export type DecisaoOnze = 'jogar' | 'correr';

export interface CartaNaMesaPublica {
  readonly posicao: Posicao;
  /** `null` quando a carta foi jogada coberta. */
  readonly carta: Carta | null;
}

export interface ContextoBot {
  readonly posicao: Posicao;
  readonly dupla: Dupla;
  readonly cartas: readonly Carta[];
  readonly vira: Carta;
  readonly tipoMao: TipoMao;
  /** Índice da vaza atual: 0, 1 ou 2. */
  readonly numeroVaza: number;
  readonly mesa: readonly CartaNaMesaPublica[];
  readonly resultadosVazas: readonly ResultadoVaza[];
  /** Todas as cartas abertas que já saíram nesta mão, inclusive as da vaza atual. */
  readonly cartasVistas: readonly Carta[];
  readonly valorMao: number;
  readonly placar: Readonly<Record<Dupla, number>>;
  /** Próximo valor que este bot pode pedir agora, ou `null`. */
  readonly podePedir: number | null;
  readonly podeCobrir: boolean;
  readonly pedido: {
    readonly autor: Posicao;
    readonly dupla: Dupla;
    readonly valorProposto: number;
    readonly podeAumentar: boolean;
  } | null;
  readonly aleatorio: Aleatorio;
}

export type DecisaoDeJogada =
  | { readonly tipo: 'carta'; readonly indice: number; readonly coberta: boolean }
  | { readonly tipo: 'pedir' };

export interface Bot {
  readonly nivel: Nivel;
  escolherJogada(contexto: ContextoBot): DecisaoDeJogada;
  responderPedido(contexto: ContextoBot): Resposta;
  /** Mão de onze de Eles: o bot vê as cartas do parceiro para decidir (UC-S02, A1). */
  decidirMaoDeOnze(contexto: ContextoBot, cartasDoParceiro: readonly Carta[]): DecisaoOnze;
}
