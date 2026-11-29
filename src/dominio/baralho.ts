import { type Carta, type Naipe, ORDEM_NAIPES_MANILHA, ORDEM_VALORES } from './carta.js';

/** Gerador de números em [0, 1). Injetável para que os testes sejam reproduzíveis. */
export type Aleatorio = () => number;

/** Baralho comum de 40 cartas, sem 8, 9, 10 e curingas (UC-I02, passo 1). */
export function criarBaralho(): Carta[] {
  const cartas: Carta[] = [];
  const naipes: readonly Naipe[] = ORDEM_NAIPES_MANILHA;
  for (const naipe of naipes) {
    for (const valor of ORDEM_VALORES) {
      cartas.push({ valor, naipe });
    }
  }
  return cartas;
}

/** Embaralhamento de Fisher–Yates. */
export function embaralhar<T>(itens: readonly T[], aleatorio: Aleatorio): T[] {
  const copia = [...itens];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j]!, copia[i]!];
  }
  return copia;
}

/** Gerador determinístico (mulberry32), útil para testes e simulações. */
export function aleatorioComSemente(semente: number): Aleatorio {
  let estado = semente >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
