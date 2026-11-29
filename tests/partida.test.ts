import { describe, expect, it } from 'vitest';
import { AcaoInvalida, FalhaNaPreparacao } from '../src/dominio/erros.js';
import { POSICOES } from '../src/dominio/mesa.js';
import { distribuicaoValida } from '../src/dominio/partida.js';
import { avancarAteOHumano, c, criarMesa } from './auxiliares.js';

// Com o pé em Oeste, Sul (humano) abre a primeira vaza.
const MAOS = {
  sul: ['3p', '4o', '5o'],
  leste: ['2p', '4e', '5e'],
  norte: ['Ap', '4c', '5c'],
  oeste: ['Kp', '6o', '6e'],
};
const VIRA = '7o'; // manilhas: Q (nenhuma distribuída)

describe('UC-I02 — preparar mão', () => {
  it('distribui três cartas por posição, revela a vira e quem está à direita do pé abre', () => {
    const { partida } = criarMesa({ semente: 7 });
    const mao = partida.mao;
    for (const p of POSICOES) expect(mao.cartas[p]).toHaveLength(3);
    expect(distribuicaoValida(mao.cartas, mao.vira)).toBe(true);
    expect(mao.abridor).toBe('sul');
    expect(mao.cortador).toBe('norte');
    expect(mao.vez).toBe('sul');
    expect(mao.valor).toBe(1);
  });

  it('a 13ª carta é a vira e a distribuição começa por quem abre', () => {
    const { partida } = criarMesa({ maos: MAOS, vira: VIRA });
    expect(partida.mao.cartas.sul).toEqual(MAOS.sul.map(c));
    expect(partida.mao.cartas.oeste).toEqual(MAOS.oeste.map(c));
    expect(partida.mao.vira).toEqual(c(VIRA));
  });

  it('E1: refaz a distribuição inválida com o mesmo pé e placar', () => {
    const invalido = Array.from({ length: 40 }, () => c('4o'));
    const { partida } = criarMesa({ baralhos: [invalido] });
    expect(distribuicaoValida(partida.mao.cartas, partida.mao.vira)).toBe(true);
    expect(partida.mao.pe).toBe('oeste');
  });

  it('E1: se o erro persiste, informa a falha', () => {
    const invalido = Array.from({ length: 40 }, () => c('4o'));
    expect(() => criarMesa({ baralhos: [invalido, invalido, invalido] })).toThrow(FalhaNaPreparacao);
  });
});

describe('UC-S02 / UC-S03 — disputar a mão', () => {
  it('a vez anda para a direita: Sul → Leste → Norte → Oeste', () => {
    const { partida } = criarMesa({ maos: MAOS, vira: VIRA });
    partida.jogarCarta('sul', 0);
    expect(partida.mao.vez).toBe('leste');
    partida.avancar();
    expect(partida.mao.vez).toBe('norte');
    partida.avancar();
    expect(partida.mao.vez).toBe('oeste');
  });

  it('E1: jogada fora da vez é recusada sem alterar o estado', () => {
    const { partida } = criarMesa({ maos: MAOS, vira: VIRA });
    partida.jogarCarta('sul', 0);
    const versao = partida.versao;
    expect(() => partida.jogarCarta('sul', 0)).toThrow(AcaoInvalida);
    expect(() => partida.jogarCarta('leste', 7)).toThrow(AcaoInvalida);
    expect(partida.versao).toBe(versao);
    expect(partida.mao.cartas.sul).toHaveLength(2);
  });

  it('apura a vaza e quem venceu abre a próxima', () => {
    const { partida } = criarMesa({ maos: MAOS, vira: VIRA });
    partida.jogarCarta('sul', 0); // 3p
    partida.avancar(); // leste 2p
    partida.avancar(); // norte Ap
    partida.avancar(); // oeste Kp
    expect(partida.fase).toBe('vaza_concluida');
    expect(partida.mao.vazas[0]!.resultado).toBe('nos');
    partida.avancar();
    expect(partida.fase).toBe('vez');
    expect(partida.mao.vez).toBe('sul');
    expect(partida.mao.mesa).toHaveLength(0);
  });

  it('soma os pontos uma vez e gira o pé para a esquerda', () => {
    const { partida } = criarMesa({ maos: MAOS, vira: VIRA });
    // 1ª vaza: Nós (3p). 2ª: Oeste vence com 6o. 3ª: Oeste abre com 6e e vence.
    partida.jogarCarta('sul', 0);
    avancarAteOHumano(partida);
    partida.jogarCarta('sul', 0); // 4o
    avancarAteOHumano(partida);
    partida.jogarCarta('sul', 0); // 5o
    while (partida.fase !== 'mao_concluida') partida.avancar();
    expect(partida.mao.resultado).toEqual({ vencedora: 'eles', pontos: 1, motivo: 'vazas' });
    expect(partida.placar).toEqual({ nos: 0, eles: 1 });

    partida.avancar();
    expect(partida.mao.numero).toBe(2);
    // A próxima mão começa à esquerda de quem abriu (Sul → Oeste); o pé gira junto.
    expect(partida.mao.pe).toBe('norte');
    expect(partida.mao.abridor).toBe('oeste');
    expect(partida.placar).toEqual({ nos: 0, eles: 1 });
  });
});

describe('UC-X01 — carta coberta', () => {
  it('é recusada na primeira vaza', () => {
    const { partida } = criarMesa({ maos: MAOS, vira: VIRA });
    expect(partida.podeCobrir('sul')).toBe(false);
    expect(() => partida.jogarCarta('sul', 0, true)).toThrow(AcaoInvalida);
    expect(partida.mao.cartas.sul).toHaveLength(3);
  });

  it('é permitida a partir da segunda vaza e não conta na comparação', () => {
    const { partida } = criarMesa({ maos: MAOS, vira: VIRA });
    partida.jogarCarta('sul', 0);
    avancarAteOHumano(partida);
    expect(partida.podeCobrir('sul')).toBe(true);
    partida.jogarCarta('sul', 1, true); // 5o coberta
    expect(partida.mao.mesa[0]!.coberta).toBe(true);
    avancarAteOHumano(partida);
    // Leste 4e, Norte 4c, Oeste 6o: o 5o coberto não conta e Oeste vence.
    expect(partida.mao.vazas[1]!.resultado).toBe('eles');
  });
});

describe('UC-S04 / UC-S05 — aumentos', () => {
  it('pedido aceito confirma o valor e passa o direito de aumentar para quem aceitou', () => {
    const { partida, bots } = criarMesa({ maos: MAOS, vira: VIRA });
    expect(partida.valorQuePodePedir('sul')).toBe(3);
    partida.pedirAumento('sul');
    expect(partida.fase).toBe('pedido');
    expect(partida.mao.pedido?.respondente).toBe('leste');
    expect(() => partida.jogarCarta('sul', 0)).toThrow(AcaoInvalida);

    bots.leste.respostas = ['aceitar'];
    partida.avancar();
    expect(partida.mao.valor).toBe(3);
    expect(partida.mao.direitoAumento).toBe('eles');
    expect(partida.fase).toBe('vez');
    expect(partida.mao.vez).toBe('sul');
    expect(partida.valorQuePodePedir('sul')).toBeNull();
    expect(() => partida.pedirAumento('sul')).toThrow(AcaoInvalida);
    expect(partida.maiorAumento).toBe(3);
  });

  it('correr do Truco dá 1 ponto a quem pediu', () => {
    const { partida, bots } = criarMesa({ maos: MAOS, vira: VIRA });
    partida.pedirAumento('sul');
    bots.leste.respostas = ['correr'];
    partida.avancar();
    expect(partida.placar).toEqual({ nos: 1, eles: 0 });
    expect(partida.mao.resultado?.motivo).toBe('correu_aumento');
    expect(partida.fase).toBe('mao_concluida');
  });

  it('contraproposta aceita o valor pendente e devolve o pedido; correr do Seis vale 3', () => {
    const { partida, bots } = criarMesa({ maos: MAOS, vira: VIRA });
    partida.pedirAumento('sul');
    bots.leste.respostas = ['aumentar'];
    partida.avancar();
    expect(partida.mao.valor).toBe(3);
    expect(partida.mao.pedido).toMatchObject({ autor: 'leste', valorProposto: 6, respondente: 'sul' });
    expect(partida.agente()).toEqual({ tipo: 'humano', posicao: 'sul' });
    partida.responderPedido('sul', 'correr');
    expect(partida.placar).toEqual({ nos: 0, eles: 3 });
  });

  it('no pedido de Doze só há Aceitar e Correr', () => {
    const { partida, bots } = criarMesa({ maos: MAOS, vira: VIRA });
    partida.pedirAumento('sul');
    bots.leste.respostas = ['aumentar', 'aumentar'];
    partida.avancar(); // Leste pede 6
    partida.responderPedido('sul', 'aumentar'); // Sul pede 9
    expect(partida.mao.pedido).toMatchObject({ autor: 'sul', valorProposto: 9, respondente: 'leste' });
    partida.avancar(); // Leste pede 12
    expect(partida.respostasPossiveis('sul')).toEqual(['aceitar', 'correr']);
    expect(() => partida.responderPedido('sul', 'aumentar')).toThrow(AcaoInvalida);
    partida.responderPedido('sul', 'aceitar');
    expect(partida.mao.valor).toBe(12);
    expect(partida.mao.direitoAumento).toBeNull();
    expect(partida.valorQuePodePedir('sul')).toBeNull();
  });

  it('pedido do parceiro é respondido pelo primeiro bot de Eles depois dele', () => {
    const { partida, bots } = criarMesa({ maos: MAOS, vira: VIRA });
    bots.norte.pedirNaProximaVez = true;
    partida.jogarCarta('sul', 0);
    partida.avancar(); // leste joga
    partida.avancar(); // norte pede
    expect(partida.mao.pedido).toMatchObject({ autor: 'norte', respondente: 'oeste' });
  });

  it('pedido de um bot de Eles é respondido pelo humano', () => {
    const { partida, bots } = criarMesa({ maos: MAOS, vira: VIRA });
    bots.leste.pedirNaProximaVez = true;
    partida.jogarCarta('sul', 0);
    partida.avancar();
    expect(partida.mao.pedido).toMatchObject({ autor: 'leste', respondente: 'sul' });
    expect(partida.respostasPossiveis('sul')).toEqual(['aceitar', 'correr', 'aumentar']);
  });
});

describe('UC-S06 / UC-S02 A1 — mão de onze', () => {
  it('Nós em 11: o humano decide; correr dá 1 ponto a Eles', () => {
    const { partida } = criarMesa({ placar: { nos: 11, eles: 5 } });
    expect(partida.mao.tipo).toBe('onze');
    expect(partida.fase).toBe('decisao_onze');
    expect(partida.agente()).toEqual({ tipo: 'humano', posicao: 'sul' });
    expect(() => partida.jogarCarta('sul', 0)).toThrow(AcaoInvalida);
    partida.decidirMaoDeOnze('sul', 'correr');
    expect(partida.placar).toEqual({ nos: 11, eles: 6 });
  });

  it('jogar fixa a mão em 3 pontos e sem aumentos', () => {
    const { partida } = criarMesa({ placar: { nos: 11, eles: 5 } });
    partida.decidirMaoDeOnze('sul', 'jogar');
    expect(partida.mao.valor).toBe(3);
    expect(partida.valorQuePodePedir('sul')).toBeNull();
    expect(() => partida.decidirMaoDeOnze('sul', 'jogar')).toThrow(AcaoInvalida);
  });

  it('Eles em 11: decide o primeiro bot de Eles na ordem de jogo', () => {
    const { partida, bots } = criarMesa({ placar: { nos: 3, eles: 11 } });
    expect(partida.mao.decisaoOnze).toEqual({ dupla: 'eles', decisor: 'leste' });
    bots.leste.decisaoOnze = 'correr';
    partida.avancar();
    expect(partida.placar).toEqual({ nos: 4, eles: 11 });
  });
});

describe('UC-X02 — mão de ferro', () => {
  it('em 11 × 11 não há aumentos nem carta coberta e vale 1 ponto', () => {
    const { partida } = criarMesa({ placar: { nos: 11, eles: 11 }, semente: 3 });
    expect(partida.mao.tipo).toBe('ferro');
    expect(partida.valorQuePodePedir('sul')).toBeNull();
    while (!partida.encerrada) {
      const agente = partida.agente();
      if (agente.tipo === 'humano') {
        expect(partida.podeCobrir('sul')).toBe(false);
        partida.jogarCarta('sul', 0);
      } else {
        partida.avancar();
      }
      if (partida.fase === 'mao_concluida') {
        // Três empates: placar segue 11 × 11 e vem outra mão de ferro.
        expect(partida.placar).toEqual({ nos: 11, eles: 11 });
        partida.avancar();
        expect(partida.mao.tipo).toBe('ferro');
      }
    }
    expect([partida.placar.nos, partida.placar.eles].sort()).toEqual([11, 12]);
  });
});

describe('UC-S10 — abandonar', () => {
  it('encerra a partida como vitória de Eles por desistência', () => {
    const { partida } = criarMesa();
    partida.abandonar();
    expect(partida.encerrada).toBe(true);
    expect(partida.vencedora).toBe('eles');
    expect(partida.desistencia).toBe(true);
    expect(() => partida.avancar()).toThrow(AcaoInvalida);
  });
});
