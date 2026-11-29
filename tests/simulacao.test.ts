import { describe, expect, it } from 'vitest';
import { aleatorioComSemente } from '../src/dominio/baralho.js';
import { type Nivel, NIVEIS } from '../src/dominio/bot.js';
import { HUMANO, POSICOES } from '../src/dominio/mesa.js';
import { Partida, distribuicaoValida } from '../src/dominio/partida.js';
import { criarBot } from '../src/bots/fabrica.js';

/** Joga partidas inteiras com um "humano" que escolhe ações legais ao acaso. */
function simular(semente: number, nivel: Nivel) {
  const aleatorio = aleatorioComSemente(semente);
  const partida = new Partida({
    nomes: { sul: 'Você', leste: 'L', norte: 'N', oeste: 'O' },
    bots: { leste: criarBot(nivel), norte: criarBot('pistoleiro'), oeste: criarBot(nivel) },
    aleatorio,
  });
  let passos = 0;
  let placarAnterior = { ...partida.placar };
  while (!partida.encerrada) {
    if (++passos > 5000) throw new Error('Partida não terminou');
    const agente = partida.agente();
    if (agente.tipo === 'humano') {
      if (partida.fase === 'decisao_onze') {
        partida.decidirMaoDeOnze(HUMANO, aleatorio() < 0.5 ? 'jogar' : 'correr');
      } else if (partida.fase === 'pedido') {
        const opcoes = partida.respostasPossiveis(HUMANO);
        partida.responderPedido(HUMANO, opcoes[Math.floor(aleatorio() * opcoes.length)]!);
      } else if (partida.valorQuePodePedir(HUMANO) !== null && aleatorio() < 0.15) {
        partida.pedirAumento(HUMANO);
      } else {
        const n = partida.mao.cartas[HUMANO].length;
        partida.jogarCarta(HUMANO, Math.floor(aleatorio() * n), partida.podeCobrir(HUMANO) && aleatorio() < 0.2);
      }
    } else {
      partida.avancar();
    }

    // Invariantes: 12 cartas por mão entre mãos, mesa e vazas; placar nunca diminui.
    const mao = partida.mao;
    const naMao = POSICOES.reduce((s, p) => s + mao.cartas[p].length, 0);
    const naMesa = partida.fase === 'vaza_concluida' || partida.fase === 'mao_concluida' || partida.encerrada
      ? 0
      : mao.mesa.length;
    const nasVazas = mao.vazas.length * 4;
    if (partida.fase === 'vez' || partida.fase === 'pedido') expect(naMao + naMesa + nasVazas).toBe(12);
    if (mao.vazas.length === 0 && mao.mesa.length === 0) expect(distribuicaoValida(mao.cartas, mao.vira)).toBe(true);
    expect(partida.placar.nos).toBeGreaterThanOrEqual(placarAnterior.nos);
    expect(partida.placar.eles).toBeGreaterThanOrEqual(placarAnterior.eles);
    placarAnterior = { ...partida.placar };
  }
  return partida;
}

describe('Simulação de partidas completas com os três níveis de bot', () => {
  for (const nivel of NIVEIS) {
    it(`${nivel}: 150 partidas terminam com um vencedor em 12 pontos ou mais`, () => {
      for (let semente = 1; semente <= 150; semente++) {
        const partida = simular(semente * 7919, nivel);
        expect(partida.vencedora).not.toBeNull();
        expect(Math.max(partida.placar.nos, partida.placar.eles)).toBeGreaterThanOrEqual(12);
        expect(partida.placar[partida.vencedora!]).toBeGreaterThanOrEqual(12);
        expect(partida.maosConcluidas).toBeGreaterThan(0);
      }
    });
  }

  it('Xerife vence o Novato na maior parte das vezes', () => {
    let vitoriasDoXerife = 0;
    const total = 200;
    for (let semente = 1; semente <= total; semente++) {
      const aleatorio = aleatorioComSemente(semente);
      // Nós = Xerife (Sul e Norte), Eles = Novato.
      const partida = new Partida({
        nomes: { sul: 'S', leste: 'L', norte: 'N', oeste: 'O' },
        bots: { leste: criarBot('novato'), norte: criarBot('xerife'), oeste: criarBot('novato') },
        aleatorio,
      });
      const xerifeNoSul = criarBot('xerife');
      // O "humano" usa a mesma lógica do Xerife, consultando a partida pelo avanço normal.
      const comoBot = partida as unknown as { opcoes: { bots: Record<string, unknown> } };
      comoBot.opcoes.bots.sul = xerifeNoSul;
      while (!partida.encerrada) {
        const agente = partida.agente();
        if (agente.tipo === 'humano') {
          (partida as unknown as { agirComoBot(p: string): void }).agirComoBot('sul');
        } else {
          partida.avancar();
        }
      }
      if (partida.vencedora === 'nos') vitoriasDoXerife++;
    }
    expect(vitoriasDoXerife / total).toBeGreaterThan(0.6);
  });
});
