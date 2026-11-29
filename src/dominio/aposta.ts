/**
 * Sequência de aumentos (UC-S04): 1 → 3 (Truco) → 6 → 9 → 12.
 */

export const SEQUENCIA_VALORES = [1, 3, 6, 9, 12] as const;
export const VALOR_MAXIMO = 12;

export function proximoValor(valorAtual: number): number | null {
  const indice = SEQUENCIA_VALORES.indexOf(valorAtual as (typeof SEQUENCIA_VALORES)[number]);
  if (indice < 0 || indice === SEQUENCIA_VALORES.length - 1) return null;
  return SEQUENCIA_VALORES[indice + 1]!;
}

export function nomeDoPedido(valor: number): string {
  switch (valor) {
    case 3:
      return 'Truco';
    case 6:
      return 'Seis';
    case 9:
      return 'Nove';
    case 12:
      return 'Doze';
    default:
      return `${valor}`;
  }
}
