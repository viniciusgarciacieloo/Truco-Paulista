import type { Bot, ContextoBot, DecisaoDeJogada, DecisaoOnze, Resposta } from '../dominio/bot.js';
import type { Carta } from '../dominio/carta.js';
import { sorteio } from './avaliacao.js';

/** Novato: escolhe entre ações legais com pouca avaliação de força (UC-I01, passo 1). */
export class BotNovato implements Bot {
  readonly nivel = 'novato' as const;

  escolherJogada(ctx: ContextoBot): DecisaoDeJogada {
    if (ctx.podePedir !== null && sorteio(ctx, 0.08)) return { tipo: 'pedir' };
    return { tipo: 'carta', indice: Math.floor(ctx.aleatorio() * ctx.cartas.length), coberta: false };
  }

  responderPedido(ctx: ContextoBot): Resposta {
    const r = ctx.aleatorio();
    if (r < 0.05 && ctx.pedido?.podeAumentar) return 'aumentar';
    return r < 0.6 ? 'aceitar' : 'correr';
  }

  decidirMaoDeOnze(ctx: ContextoBot, _cartasDoParceiro: readonly Carta[]): DecisaoOnze {
    return sorteio(ctx, 0.5) ? 'jogar' : 'correr';
  }
}
