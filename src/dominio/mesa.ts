/**
 * Posições da mesa e duplas (UC-I01).
 * A vez avança para a direita: Sul → Leste → Norte → Oeste → Sul (UC-S02, passo 3).
 */

export type Posicao = 'sul' | 'leste' | 'norte' | 'oeste';
export type Dupla = 'nos' | 'eles';

export const POSICOES: readonly Posicao[] = ['sul', 'leste', 'norte', 'oeste'];

/** Posição do jogador humano. */
export const HUMANO: Posicao = 'sul';

export function duplaDe(posicao: Posicao): Dupla {
  return posicao === 'sul' || posicao === 'norte' ? 'nos' : 'eles';
}

export function outraDupla(dupla: Dupla): Dupla {
  return dupla === 'nos' ? 'eles' : 'nos';
}

/** Posição à direita, ou seja, a próxima na ordem de jogo. */
export function proxima(posicao: Posicao): Posicao {
  return POSICOES[(POSICOES.indexOf(posicao) + 1) % 4]!;
}

/** Posição à esquerda, ou seja, a anterior na ordem de jogo. */
export function anterior(posicao: Posicao): Posicao {
  return POSICOES[(POSICOES.indexOf(posicao) + 3) % 4]!;
}

export function parceiroDe(posicao: Posicao): Posicao {
  return proxima(proxima(posicao));
}

/** As quatro posições na ordem de jogo, começando por `inicio`. */
export function ordemAPartirDe(inicio: Posicao): Posicao[] {
  const ordem: Posicao[] = [inicio];
  while (ordem.length < 4) ordem.push(proxima(ordem[ordem.length - 1]!));
  return ordem;
}

/** Primeiro integrante da dupla na ordem de jogo depois de `depoisDe` (exclusive). */
export function primeiroDaDuplaApos(dupla: Dupla, depoisDe: Posicao): Posicao {
  let atual = proxima(depoisDe);
  while (duplaDe(atual) !== dupla) atual = proxima(atual);
  return atual;
}

/** Primeiro integrante da dupla na ordem de jogo a partir de `inicio` (inclusive). */
export function primeiroDaDuplaAPartirDe(dupla: Dupla, inicio: Posicao): Posicao {
  return ordemAPartirDe(inicio).find((p) => duplaDe(p) === dupla)!;
}

/**
 * Pé e abertura da mão seguinte (UC-S02, passo 6):
 * "a próxima mão começa pelo jogador à esquerda de quem abriu a primeira vaza da mão anterior.
 *  O pé gira na mesma direção."
 * Como a vez anda para a direita, "à esquerda" é a posição anterior na ordem de jogo.
 * A abertura continua sendo a posição à direita do novo pé (UC-I02, passo 1).
 */
export function proximoPe(peAtual: Posicao): Posicao {
  return anterior(peAtual);
}

export function abridorDaMao(pe: Posicao): Posicao {
  return proxima(pe);
}
