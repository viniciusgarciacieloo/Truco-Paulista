/**
 * Cartas, ordem de força e manilhas (UC-I02, "Ordem usada no passo 3").
 */

export type Naipe = 'ouros' | 'espadas' | 'copas' | 'paus';

/** Valores do baralho de 40 cartas (sem 8, 9, 10 e curingas). */
export type Valor = '4' | '5' | '6' | '7' | 'Q' | 'J' | 'K' | 'A' | '2' | '3';

export interface Carta {
  readonly valor: Valor;
  readonly naipe: Naipe;
}

/** Ordem das cartas comuns, da menor para a maior: 4 < 5 < 6 < 7 < Q < J < K < A < 2 < 3. */
export const ORDEM_VALORES: readonly Valor[] = ['4', '5', '6', '7', 'Q', 'J', 'K', 'A', '2', '3'];

/** Ordem das manilhas, da menor para a maior: Ouros < Espadas < Copas < Paus. */
export const ORDEM_NAIPES_MANILHA: readonly Naipe[] = ['ouros', 'espadas', 'copas', 'paus'];

export const SIMBOLO_NAIPE: Record<Naipe, string> = {
  ouros: '♦',
  espadas: '♠',
  copas: '♥',
  paus: '♣',
};

/** Força mínima de uma manilha. Cartas comuns vão de 0 a 9; manilhas, de 10 a 13. */
export const FORCA_MINIMA_MANILHA = ORDEM_VALORES.length;

/** As manilhas são as cartas do valor logo acima da vira. Se a vira for 3, as manilhas são os 4. */
export function valorManilha(vira: Carta): Valor {
  const indice = ORDEM_VALORES.indexOf(vira.valor);
  return ORDEM_VALORES[(indice + 1) % ORDEM_VALORES.length]!;
}

export function ehManilha(carta: Carta, vira: Carta): boolean {
  return carta.valor === valorManilha(vira);
}

/**
 * Força da carta para a mão com esta vira. Qualquer manilha supera uma carta comum.
 * O naipe só desempata manilhas; cartas comuns do mesmo valor têm a mesma força.
 */
export function forca(carta: Carta, vira: Carta): number {
  if (ehManilha(carta, vira)) {
    return FORCA_MINIMA_MANILHA + ORDEM_NAIPES_MANILHA.indexOf(carta.naipe);
  }
  return ORDEM_VALORES.indexOf(carta.valor);
}

export function mesmaCarta(a: Carta, b: Carta): boolean {
  return a.valor === b.valor && a.naipe === b.naipe;
}

export function descreverCarta(carta: Carta): string {
  return `${carta.valor}${SIMBOLO_NAIPE[carta.naipe]}`;
}
