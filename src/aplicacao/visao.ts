/**
 * Visão da mesa para o jogador humano (UC-S07). Só contém o que ele pode ver:
 * as cartas dos bots nunca saem do servidor, exceto as do parceiro durante a
 * decisão autorizada da mão de onze (UC-S06).
 */
import { nomeDoPedido } from '../dominio/aposta.js';
import type { Nivel, Resposta, TipoMao } from '../dominio/bot.js';
import { type Carta, SIMBOLO_NAIPE, ehManilha, valorManilha } from '../dominio/carta.js';
import { type Dupla, type Posicao, HUMANO, POSICOES, duplaDe, parceiroDe } from '../dominio/mesa.js';
import type { EventoHistorico, Fase, MotivoFimDaMao, VazaApurada } from '../dominio/partida.js';
import { NOMES_DOS_BOTS, type Registro } from './servicoPartidas.js';

const LIMITE_HISTORICO = 80;

export interface CartaVisivel {
  readonly valor: string;
  readonly naipe: string;
  readonly simbolo: string;
  readonly manilha: boolean;
}

export interface VisaoPartida {
  readonly id: string;
  readonly versao: number;
  readonly fase: Fase;
  readonly estado: Registro['estado'];
  readonly substituidaPor: string | null;
  readonly config: { readonly nome: string; readonly nivel: Nivel; readonly serie: boolean };
  readonly jogadores: Record<Posicao, {
    readonly nome: string;
    readonly dupla: Dupla;
    readonly nivel: Nivel | null;
    readonly cartas: number;
  }>;
  readonly placar: Readonly<Record<Dupla, number>>;
  readonly serie: {
    readonly quedas: Readonly<Record<Dupla, number>>;
    readonly numeroDaQueda: number;
    readonly vencedora: Dupla | null;
    readonly desistencia: boolean;
  } | null;
  readonly mao: {
    readonly numero: number;
    readonly tipo: TipoMao;
    readonly pe: Posicao;
    readonly cortador: Posicao;
    readonly abridor: Posicao;
    readonly vira: CartaVisivel;
    readonly manilha: string;
    readonly valor: number;
    readonly vazas: readonly (Dupla | 'empate')[];
    readonly vez: Posicao | null;
    readonly abridorVaza: Posicao;
    /** Dono da carta que venceu a vaza recém-apurada, para destacá-la na mesa. */
    readonly vencedoraVaza: Posicao | null;
    readonly mesa: readonly {
      readonly posicao: Posicao;
      readonly carta: CartaVisivel | null;
      readonly coberta: boolean;
      readonly oculta: boolean;
    }[];
    readonly minhasCartas: readonly { readonly indice: number; readonly carta: CartaVisivel | null }[];
    readonly cartasDoParceiro: readonly CartaVisivel[] | null;
    readonly pedido: {
      readonly autor: Posicao;
      readonly dupla: Dupla;
      readonly valorProposto: number;
      readonly nome: string;
      readonly respondente: Posicao;
    } | null;
    readonly decisaoOnze: { readonly dupla: Dupla; readonly decisor: Posicao } | null;
    readonly resultado: {
      readonly vencedora: Dupla | null;
      readonly pontos: number;
      readonly motivo: MotivoFimDaMao;
    } | null;
  };
  readonly aguardando: { readonly tipo: 'voce' | 'bot' | 'transicao' | 'nada'; readonly posicao: Posicao | null };
  readonly acoes: {
    readonly jogar: boolean;
    readonly cobrir: boolean;
    readonly pedir: { readonly valor: number; readonly nome: string } | null;
    readonly responder: readonly Resposta[];
    readonly decidirOnze: boolean;
    readonly avancar: boolean;
  };
  readonly historico: readonly EventoHistorico[];
  readonly resultado: {
    readonly vitoria: boolean;
    readonly desistencia: boolean;
    readonly placar: Readonly<Record<Dupla, number>>;
    readonly maosConcluidas: number;
    readonly maiorAumento: number | null;
  } | null;
}

/** Com quatro cartas na mesa, a vaza já foi apurada. */
function vencedoraDaUltimaVaza(cartasNaMesa: number, vazas: readonly VazaApurada[]): Posicao | null {
  const ultima = vazas[vazas.length - 1];
  if (cartasNaMesa < 4 || !ultima || ultima.resultado === 'empate') return null;
  return ultima.proximoAbridor;
}

function cartaVisivel(carta: Carta, vira: Carta): CartaVisivel {
  return { valor: carta.valor, naipe: carta.naipe, simbolo: SIMBOLO_NAIPE[carta.naipe], manilha: ehManilha(carta, vira) };
}

export function montarVisao(registro: Registro): VisaoPartida {
  const partida = registro.partida;
  const mao = partida.mao;
  const fase = partida.fase;
  const ferro = mao.tipo === 'ferro';
  const vazaRevelada = fase !== 'vez' && fase !== 'pedido';
  const agente = partida.agente();
  const respostas = partida.respostasPossiveis(HUMANO);
  const valorPedido = partida.valorQuePodePedir(HUMANO);
  const ativa = registro.estado === 'ativa';

  const nomes: Record<Posicao, string> = { sul: registro.config.nome, ...NOMES_DOS_BOTS };
  const jogadores = Object.fromEntries(
    POSICOES.map((p) => [
      p,
      {
        nome: nomes[p],
        dupla: duplaDe(p),
        nivel: p === HUMANO ? null : p === 'norte' ? 'pistoleiro' : registro.config.nivel,
        cartas: mao.cartas[p].length,
      },
    ]),
  ) as VisaoPartida['jogadores'];

  const mostrarParceiro = fase === 'decisao_onze' && mao.decisaoOnze?.dupla === 'nos';

  return {
    id: registro.id,
    versao: partida.versao,
    fase,
    estado: registro.estado,
    substituidaPor: registro.substituidaPor,
    config: registro.config,
    jogadores,
    placar: { ...partida.placar },
    serie: registro.serie
      ? {
          quedas: { ...registro.serie.quedas },
          numeroDaQueda: registro.serie.numeroDaQueda,
          vencedora: registro.serie.vencedora,
          desistencia: registro.serie.desistencia,
        }
      : null,
    mao: {
      numero: mao.numero,
      tipo: mao.tipo,
      pe: mao.pe,
      cortador: mao.cortador,
      abridor: mao.abridor,
      vira: cartaVisivel(mao.vira, mao.vira),
      manilha: valorManilha(mao.vira),
      valor: mao.valor,
      vazas: mao.vazas.map((v) => v.resultado),
      vez: fase === 'vez' || fase === 'pedido' ? mao.vez : null,
      abridorVaza: mao.abridorVaza,
      vencedoraVaza: vencedoraDaUltimaVaza(mao.mesa.length, mao.vazas),
      mesa: mao.mesa.map((j) => {
        const oculta = ferro && !vazaRevelada;
        return {
          posicao: j.posicao,
          carta: j.coberta || oculta ? null : cartaVisivel(j.carta, mao.vira),
          coberta: j.coberta,
          oculta,
        };
      }),
      minhasCartas: mao.cartas[HUMANO].map((c, indice) => ({
        indice,
        carta: ferro ? null : cartaVisivel(c, mao.vira),
      })),
      cartasDoParceiro: mostrarParceiro ? mao.cartas[parceiroDe(HUMANO)].map((c) => cartaVisivel(c, mao.vira)) : null,
      pedido: mao.pedido
        ? {
            autor: mao.pedido.autor,
            dupla: mao.pedido.dupla,
            valorProposto: mao.pedido.valorProposto,
            nome: nomeDoPedido(mao.pedido.valorProposto),
            respondente: mao.pedido.respondente,
          }
        : null,
      decisaoOnze: mao.decisaoOnze ? { ...mao.decisaoOnze } : null,
      resultado: mao.resultado ? { ...mao.resultado } : null,
    },
    aguardando: {
      tipo:
        agente.tipo === 'humano' ? 'voce' : agente.tipo === 'bot' ? 'bot' : agente.tipo === 'transicao' ? 'transicao' : 'nada',
      posicao: agente.tipo === 'humano' || agente.tipo === 'bot' ? agente.posicao : null,
    },
    acoes: {
      jogar: ativa && fase === 'vez' && mao.vez === HUMANO,
      cobrir: ativa && partida.podeCobrir(HUMANO),
      pedir: ativa && valorPedido !== null ? { valor: valorPedido, nome: nomeDoPedido(valorPedido) } : null,
      responder: ativa ? respostas : [],
      decidirOnze: ativa && fase === 'decisao_onze' && mao.decisaoOnze?.decisor === HUMANO,
      avancar: ativa && (agente.tipo === 'bot' || agente.tipo === 'transicao'),
    },
    historico: partida.historico.slice(-LIMITE_HISTORICO),
    resultado: partida.encerrada
      ? {
          vitoria: partida.vencedora === 'nos',
          desistencia: partida.desistencia,
          placar: { ...partida.placar },
          maosConcluidas: partida.maosConcluidas,
          maiorAumento: partida.maiorAumento,
        }
      : null,
  };
}
