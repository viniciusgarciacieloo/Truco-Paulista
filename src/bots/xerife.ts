import type { ContextoBot, DecisaoDeJogada, Nivel, Resposta } from '../dominio/bot.js';
import { outraDupla } from '../dominio/mesa.js';
import { PONTOS_PARA_VENCER } from '../dominio/partida.js';
import { cartaGarantida, sorteio } from './avaliacao.js';
import { BotPistoleiro } from './pistoleiro.js';

/**
 * Xerife: além do que o Pistoleiro faz, conta as cartas públicas que já saíram,
 * sabe quando tem a maior carta restante, esconde descartes e pode blefar (UC-I01, passo 1).
 */
export class BotXerife extends BotPistoleiro {
  override readonly nivel: Nivel = 'xerife';

  protected override confianca(ctx: ContextoBot): number {
    const garantidas = ctx.cartas.filter((c) => cartaGarantida(c, ctx)).length;
    return super.confianca(ctx) + garantidas * 1.4;
  }

  protected override querPedir(ctx: ContextoBot, valor: number): boolean {
    if (super.querPedir(ctx, valor)) return true;
    // Blefe: pede com mão fraca de vez em quando, mais ainda no início da mão.
    const chance = ctx.numeroVaza === 0 ? 0.12 : 0.07;
    return valor <= 6 && sorteio(ctx, chance);
  }

  override responderPedido(ctx: ContextoBot): Resposta {
    const resposta = super.responderPedido(ctx);
    const pedido = ctx.pedido!;
    const entregaPartida = ctx.placar[outraDupla(ctx.dupla)] + ctx.valorMao >= PONTOS_PARA_VENCER;
    if (resposta === 'correr' && !entregaPartida) {
      // Blefe na resposta: às vezes devolve um aumento em vez de correr.
      if (pedido.podeAumentar && pedido.valorProposto <= 6 && sorteio(ctx, 0.1)) return 'aumentar';
      if (sorteio(ctx, 0.08)) return 'aceitar';
    }
    return resposta;
  }

  protected override descartar(ctx: ContextoBot, indice: number): DecisaoDeJogada {
    // Descarte coberto não entrega informação aos adversários (UC-X01).
    return { tipo: 'carta', indice, coberta: ctx.podeCobrir && sorteio(ctx, 0.6) };
  }
}
