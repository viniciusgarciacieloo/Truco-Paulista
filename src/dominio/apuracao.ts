/**
 * Apuração das vazas e da mão (UC-S02, "Apuração do passo 4", e A4).
 */
import { type Carta, forca } from './carta.js';
import { type Dupla, type Posicao, duplaDe } from './mesa.js';

export interface Jogada {
  readonly posicao: Posicao;
  readonly carta: Carta;
  /** Carta coberta (UC-X01): aparece pelo verso e não conta na comparação. */
  readonly coberta: boolean;
}

export type ResultadoVaza = Dupla | 'empate';

export interface ApuracaoVaza {
  readonly resultado: ResultadoVaza;
  /** Quem abre a vaza seguinte, se a mão continuar. */
  readonly proximoAbridor: Posicao;
  /** Posições donas das cartas de maior força (vazio se todas estavam cobertas). */
  readonly maiores: readonly Posicao[];
}

/**
 * Compara as quatro cartas da vaza, na ordem em que foram jogadas.
 * - Cartas cobertas são ignoradas.
 * - Se as maiores forem da mesma dupla, ela vence; abre a próxima quem jogou primeiro entre elas.
 * - Se as maiores forem das duas duplas, dá canga (empate); abre quem jogou primeiro uma delas.
 * - Quatro cartas cobertas também empatam; recomeça quem abriu a vaza empatada.
 */
export function apurarVaza(jogadas: readonly Jogada[], vira: Carta): ApuracaoVaza {
  if (jogadas.length === 0) throw new Error('Não há jogadas para apurar.');
  const abertas = jogadas.filter((j) => !j.coberta);
  if (abertas.length === 0) {
    return { resultado: 'empate', proximoAbridor: jogadas[0]!.posicao, maiores: [] };
  }
  const maiorForca = Math.max(...abertas.map((j) => forca(j.carta, vira)));
  const maiores = abertas.filter((j) => forca(j.carta, vira) === maiorForca);
  const duplas = new Set(maiores.map((j) => duplaDe(j.posicao)));
  const primeiro = maiores[0]!.posicao;
  return {
    resultado: duplas.size === 1 ? duplaDe(primeiro) : 'empate',
    proximoAbridor: primeiro,
    maiores: maiores.map((j) => j.posicao),
  };
}

/**
 * Resultado da mão a partir das vazas já apuradas, conforme a tabela do UC-S02:
 *
 * | 1ª vaza | 2ª vaza     | 3ª vaza | Resultado               |
 * |---------|-------------|---------|-------------------------|
 * | A       | A ou empate | —       | A vence na segunda vaza |
 * | Empate  | A           | —       | A vence na segunda vaza |
 * | A       | B           | A       | A vence                 |
 * | A       | B           | B       | B vence                 |
 * | A       | B           | Empate  | A vence                 |
 * | Empate  | Empate      | A       | A vence                 |
 * | Empate  | Empate      | Empate  | Ninguém pontua          |
 *
 * Retorna `null` enquanto a mão precisa de mais vazas.
 */
export function resultadoDaMao(vazas: readonly ResultadoVaza[]): ResultadoVaza | null {
  const vitorias = (d: Dupla) => vazas.filter((v) => v === d).length;
  for (const dupla of ['nos', 'eles'] as const) {
    if (vitorias(dupla) >= 2) return dupla;
  }
  if (vazas.length >= 2) {
    const [primeira, segunda] = vazas;
    if (primeira !== 'empate' && segunda === 'empate') return primeira!;
    if (primeira === 'empate' && segunda !== 'empate') return segunda!;
  }
  if (vazas.length >= 3) {
    const nos = vitorias('nos');
    const eles = vitorias('eles');
    if (nos !== eles) return nos > eles ? 'nos' : 'eles';
    // Uma vitória para cada lado e a terceira empatada: vence quem ganhou a primeira.
    const primeiraVencida = vazas.find((v) => v !== 'empate');
    return primeiraVencida ?? 'empate';
  }
  return null;
}
