import { aleatorioComSemente, criarBaralho, embaralhar } from '../src/dominio/baralho.js';
import type { Bot, ContextoBot, DecisaoDeJogada, DecisaoOnze, Resposta } from '../src/dominio/bot.js';
import { type Carta, type Naipe, type Valor, mesmaCarta } from '../src/dominio/carta.js';
import { type Dupla, type Posicao, abridorDaMao, ordemAPartirDe } from '../src/dominio/mesa.js';
import { Partida } from '../src/dominio/partida.js';

const NAIPES: Record<string, Naipe> = { o: 'ouros', e: 'espadas', c: 'copas', p: 'paus' };

/** Atalho: c('3p') = 3 de paus, c('Ko') = rei de ouros. */
export function c(codigo: string): Carta {
  return { valor: codigo.slice(0, -1) as Valor, naipe: NAIPES[codigo.slice(-1)]! };
}

/** Monta um baralho na ordem em que a mesa distribui, para forçar mãos conhecidas. */
export function baralhoCom(maos: Record<Posicao, string[]>, vira: string, pe: Posicao): Carta[] {
  const ordem = ordemAPartirDe(abridorDaMao(pe));
  const topo: Carta[] = [];
  for (let passagem = 0; passagem < 3; passagem++) {
    for (const p of ordem) topo.push(c(maos[p][passagem]!));
  }
  topo.push(c(vira));
  const resto = criarBaralho().filter((carta) => !topo.some((t) => mesmaCarta(t, carta)));
  return [...topo, ...resto];
}

/** Bot de teste: joga sempre a primeira carta aberta e responde conforme o roteiro. */
export class BotRoteirizado implements Bot {
  readonly nivel = 'pistoleiro' as const;
  respostas: Resposta[] = [];
  decisaoOnze: DecisaoOnze = 'jogar';
  pedirNaProximaVez = false;
  contextos: ContextoBot[] = [];

  escolherJogada(ctx: ContextoBot): DecisaoDeJogada {
    this.contextos.push(ctx);
    if (this.pedirNaProximaVez && ctx.podePedir !== null) {
      this.pedirNaProximaVez = false;
      return { tipo: 'pedir' };
    }
    return { tipo: 'carta', indice: 0, coberta: false };
  }
  responderPedido(ctx: ContextoBot): Resposta {
    this.contextos.push(ctx);
    return this.respostas.shift() ?? 'aceitar';
  }
  decidirMaoDeOnze(): DecisaoOnze {
    return this.decisaoOnze;
  }
}

export interface MesaDeTeste {
  partida: Partida;
  bots: { leste: BotRoteirizado; norte: BotRoteirizado; oeste: BotRoteirizado };
}

export function criarMesa(opcoes: {
  pe?: Posicao;
  maos?: Record<Posicao, string[]>;
  vira?: string;
  placar?: Record<Dupla, number>;
  baralhos?: Carta[][];
  semente?: number;
} = {}): MesaDeTeste {
  const bots = { leste: new BotRoteirizado(), norte: new BotRoteirizado(), oeste: new BotRoteirizado() };
  const pe = opcoes.pe ?? 'oeste';
  const fila = opcoes.baralhos ? [...opcoes.baralhos] : opcoes.maos ? [baralhoCom(opcoes.maos, opcoes.vira!, pe)] : [];
  const aleatorio = aleatorioComSemente(opcoes.semente ?? 42);
  const partida = new Partida({
    nomes: { sul: 'Você', leste: 'Leste', norte: 'Norte', oeste: 'Oeste' },
    bots,
    aleatorio,
    pe,
    placarInicial: opcoes.placar,
    fonteDoBaralho: fila.length > 0 ? () => fila.shift() ?? embaralhar(criarBaralho(), aleatorio) : undefined,
  });
  return { partida, bots };
}

/** Avança a mesa enquanto não for a vez do humano (bots e transições). */
export function avancarAteOHumano(partida: Partida, limite = 50): void {
  for (let i = 0; i < limite; i++) {
    const agente = partida.agente();
    if (agente.tipo === 'humano' || agente.tipo === 'nenhum') return;
    partida.avancar();
  }
  throw new Error('A mesa não chegou à vez do humano.');
}
