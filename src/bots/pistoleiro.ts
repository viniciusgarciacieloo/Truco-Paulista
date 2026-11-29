import type { Bot, ContextoBot, DecisaoDeJogada, DecisaoOnze, Nivel, Resposta } from '../dominio/bot.js';
import { type Carta, forca } from '../dominio/carta.js';
import { outraDupla } from '../dominio/mesa.js';
import { PONTOS_PARA_VENCER } from '../dominio/partida.js';
import { bonusDasVazas, indicesPorForca, pesoDaCarta, pesoDaMao, situacaoDaVaza, sorteio } from './avaliacao.js';

/**
 * Pistoleiro: avalia as próprias cartas e os resultados já conhecidos (UC-I01, passo 1).
 * Joga a carta mais barata que resolve a vaza, guarda as fortes e só pede com mão boa.
 */
export class BotPistoleiro implements Bot {
  readonly nivel: Nivel = 'pistoleiro';

  escolherJogada(ctx: ContextoBot): DecisaoDeJogada {
    if (ctx.podePedir !== null && this.querPedir(ctx, ctx.podePedir)) return { tipo: 'pedir' };
    return this.escolherCarta(ctx);
  }

  responderPedido(ctx: ContextoBot): Resposta {
    const pedido = ctx.pedido!;
    // Correr entregaria a partida: não há nada a perder aceitando.
    if (ctx.placar[outraDupla(ctx.dupla)] + ctx.valorMao >= PONTOS_PARA_VENCER) return 'aceitar';
    const confianca = this.confianca(ctx);
    const limiteAceitar = 2.4 + (pedido.valorProposto / 3) * 0.8;
    if (pedido.podeAumentar && confianca >= limiteAceitar + 2.6) return 'aumentar';
    return confianca >= limiteAceitar ? 'aceitar' : 'correr';
  }

  decidirMaoDeOnze(ctx: ContextoBot, cartasDoParceiro: readonly Carta[]): DecisaoOnze {
    const pesos = [...ctx.cartas, ...cartasDoParceiro].map((c) => pesoDaCarta(c, ctx.vira)).sort((a, b) => b - a);
    const melhores = pesos.slice(0, 3).reduce((s, p) => s + p, 0);
    return melhores >= 5.5 ? 'jogar' : 'correr';
  }

  /** Quanto o bot confia em vencer a mão com o que ainda tem. */
  protected confianca(ctx: ContextoBot): number {
    return pesoDaMao(ctx.cartas, ctx.vira) + bonusDasVazas(ctx) + this.bonusDaMesa(ctx);
  }

  /** Se o parceiro já está levando a vaza atual, a mão fica mais segura. */
  protected bonusDaMesa(ctx: ContextoBot): number {
    const situacao = situacaoDaVaza(ctx);
    if (situacao.levando === ctx.dupla) return situacao.faltamDepois === 0 ? 1.5 : 0.7;
    return 0;
  }

  protected querPedir(ctx: ContextoBot, valor: number): boolean {
    const limite = 5.2 + (valor - 3) * 0.35;
    return this.confianca(ctx) >= limite && sorteio(ctx, 0.75);
  }

  protected escolherCarta(ctx: ContextoBot): DecisaoDeJogada {
    const ordem = indicesPorForca(ctx.cartas, ctx.vira);
    const maisFraca = ordem[0]!;
    const maisForte = ordem[ordem.length - 1]!;
    const situacao = situacaoDaVaza(ctx);
    const jogar = (indice: number, coberta = false): DecisaoDeJogada => ({ tipo: 'carta', indice, coberta });

    // Abrindo a vaza.
    if (situacao.maiorForca === null) {
      const precisaFechar = ctx.resultadosVazas.some((r) => r === ctx.dupla || r === 'empate');
      if (precisaFechar || ctx.numeroVaza > 0) return jogar(maisForte);
      // Na primeira vaza, sai com a carta do meio e guarda a mais forte.
      return jogar(ordem[Math.floor(ordem.length / 2)]!);
    }

    // Parceiro levando: descarta a mais fraca.
    if (situacao.levando === ctx.dupla) return this.descartar(ctx, maisFraca);

    const vencedoras = ordem.filter((i) => forca(ctx.cartas[i]!, ctx.vira) > situacao.maiorForca!);
    if (vencedoras.length > 0) return jogar(vencedoras[0]!);

    // Canga vale a pena quando a primeira vaza já é nossa.
    const empata = ordem.find((i) => forca(ctx.cartas[i]!, ctx.vira) === situacao.maiorForca);
    if (empata !== undefined && ctx.resultadosVazas[0] === ctx.dupla) return jogar(empata);

    return this.descartar(ctx, maisFraca);
  }

  /** Descarte simples; o Xerife sobrescreve para esconder a carta. */
  protected descartar(_ctx: ContextoBot, indice: number): DecisaoDeJogada {
    return { tipo: 'carta', indice, coberta: false };
  }
}
