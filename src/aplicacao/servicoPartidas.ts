/**
 * Serviço de aplicação: um método por caso de uso de sistema.
 * Guarda as mesas em memória (a sessão de jogo vive enquanto o servidor estiver no ar).
 */
import { randomUUID } from 'node:crypto';
import { type Aleatorio } from '../dominio/baralho.js';
import { type DecisaoOnze, type Nivel, NIVEIS, type Resposta } from '../dominio/bot.js';
import { AcaoInvalida, AcaoObsoleta, ConfiguracaoInvalida } from '../dominio/erros.js';
import { type Dupla, HUMANO } from '../dominio/mesa.js';
import { Partida } from '../dominio/partida.js';
import { criarBot } from '../bots/fabrica.js';

export const NOME_PADRAO = 'Forasteiro';
export const NIVEL_PADRAO: Nivel = 'pistoleiro';
export const TAMANHO_MAXIMO_NOME = 20;

/** Nomes dos bots. O parceiro (Norte) é sempre Pistoleiro (UC-I01, passo 1). */
export const NOMES_DOS_BOTS = {
  norte: 'Tonho Ferradura',
  leste: 'Dona Rosa Colt',
  oeste: 'Zé Poeira',
} as const;

export interface Configuracao {
  readonly nome: string;
  readonly nivel: Nivel;
  readonly serie: boolean;
}

export interface DadosDeEntrada {
  readonly nome?: unknown;
  readonly nivel?: unknown;
  readonly serie?: unknown;
}

/** UC-S13: série em até três quedas. */
export interface Serie {
  readonly id: string;
  readonly quedas: Record<Dupla, number>;
  numeroDaQueda: number;
  vencedora: Dupla | null;
  desistencia: boolean;
}

export type EstadoRegistro = 'ativa' | 'encerrada' | 'substituida';

export interface Registro {
  readonly id: string;
  readonly partida: Partida;
  readonly config: Configuracao;
  readonly serie: Serie | null;
  estado: EstadoRegistro;
  substituidaPor: string | null;
  contabilizada: boolean;
  atualizadaEm: number;
}

export type AcaoDeJogo =
  | { readonly tipo: 'jogar'; readonly indice: number; readonly coberta?: boolean }
  | { readonly tipo: 'pedir' }
  | { readonly tipo: 'responder'; readonly resposta: Resposta }
  | { readonly tipo: 'onze'; readonly decisao: DecisaoOnze }
  | { readonly tipo: 'avancar' };

export class PartidaNaoEncontrada extends Error {
  constructor() {
    super('Partida não encontrada. Ela pode ter expirado.');
    this.name = 'PartidaNaoEncontrada';
  }
}

/** UC-S01, passo 3 e A1: nome sem espaços sobrando; vazio vira Forasteiro. */
export function normalizarNome(nome: unknown): string {
  if (typeof nome !== 'string') return NOME_PADRAO;
  const limpo = nome.replace(/\s+/g, ' ').trim().slice(0, TAMANHO_MAXIMO_NOME).trim();
  return limpo.length > 0 ? limpo : NOME_PADRAO;
}

export function validarConfiguracao(dados: DadosDeEntrada): Configuracao {
  const nivel = dados.nivel === undefined || dados.nivel === null || dados.nivel === '' ? NIVEL_PADRAO : dados.nivel;
  if (typeof nivel !== 'string' || !NIVEIS.includes(nivel as Nivel)) {
    throw new ConfiguracaoInvalida('Escolha um nível disponível: Novato, Pistoleiro ou Xerife.');
  }
  return { nome: normalizarNome(dados.nome), nivel: nivel as Nivel, serie: dados.serie === true };
}

export interface OpcoesServico {
  readonly aleatorio?: Aleatorio;
  /** Tempo sem uso após o qual a mesa é descartada. */
  readonly expiracaoMs?: number;
}

export class ServicoPartidas {
  private readonly registros = new Map<string, Registro>();
  /** Chaves de requisição já processadas: evitam mesas duplicadas (UC-S01 E2, UC-S11 E2, UC-S12 E2). */
  private readonly chaves = new Map<string, string>();
  private readonly aleatorio: Aleatorio;
  private readonly expiracaoMs: number;

  constructor(opcoes: OpcoesServico = {}) {
    this.aleatorio = opcoes.aleatorio ?? Math.random;
    this.expiracaoMs = opcoes.expiracaoMs ?? 6 * 60 * 60 * 1000;
  }

  /** UC-S01: iniciar partida (ou série, UC-S13). */
  iniciar(dados: DadosDeEntrada, chave?: string): Registro {
    const existente = this.porChave(chave);
    if (existente) return existente;
    const config = validarConfiguracao(dados);
    const serie = config.serie ? this.novaSerie() : null;
    return this.lembrarChave(chave, this.criarRegistro(config, serie));
  }

  /** UC-S07: consultar a mesa. */
  obter(id: string): Registro {
    const registro = this.registros.get(id);
    if (!registro) throw new PartidaNaoEncontrada();
    registro.atualizadaEm = Date.now();
    return registro;
  }

  /** UC-S02 a UC-S06, UC-X01 e UC-X02: aplica uma ação na mesa vigente. */
  executar(id: string, versao: unknown, acao: AcaoDeJogo): Registro {
    const registro = this.obterVigente(id, versao);
    const partida = registro.partida;
    switch (acao.tipo) {
      case 'jogar':
        partida.jogarCarta(HUMANO, acao.indice, acao.coberta === true);
        break;
      case 'pedir':
        partida.pedirAumento(HUMANO);
        break;
      case 'responder':
        partida.responderPedido(HUMANO, acao.resposta);
        break;
      case 'onze':
        partida.decidirMaoDeOnze(HUMANO, acao.decisao);
        break;
      case 'avancar':
        partida.avancar();
        break;
      default:
        throw new AcaoInvalida('Ação desconhecida.');
    }
    this.atualizarEncerramento(registro);
    return registro;
  }

  /** UC-S10: abandonar a partida (e a série, se houver). */
  abandonar(id: string, versao?: unknown): Registro {
    const registro = this.obterVigente(id, versao);
    registro.partida.abandonar();
    this.atualizarEncerramento(registro);
    return registro;
  }

  /** UC-S13, A2: abandonar a série no intervalo entre quedas. */
  abandonarSerie(id: string): Registro {
    const registro = this.obter(id);
    const serie = registro.serie;
    if (!serie) throw new AcaoInvalida('Esta partida não faz parte de uma série.');
    if (registro.estado === 'substituida') throw new AcaoObsoleta();
    if (registro.estado !== 'encerrada') throw new AcaoInvalida('A queda ainda está em andamento: use Abandonar.');
    if (serie.vencedora) throw new AcaoInvalida('A série já terminou.');
    serie.vencedora = 'eles';
    serie.desistencia = true;
    return registro;
  }

  /** UC-S11: trocar a partida atual por uma nova com a mesma configuração. */
  reiniciar(id: string, chave?: string): Registro {
    const existente = this.porChave(chave);
    if (existente) return existente;
    const registro = this.obter(id);
    if (registro.estado === 'substituida') return this.obter(registro.substituidaPor!);
    if (registro.estado !== 'ativa') throw new AcaoInvalida('Só é possível reiniciar uma partida em andamento.');
    // A2: na série, o placar de quedas é preservado e só a queda atual recomeça.
    return this.lembrarChave(chave, this.substituir(registro, registro.serie));
  }

  /** UC-S12: jogar novamente após o resultado (revanche da série em UC-S12, A2). */
  jogarNovamente(id: string, chave?: string): Registro {
    const existente = this.porChave(chave);
    if (existente) return existente;
    const registro = this.obter(id);
    if (registro.estado === 'substituida') return this.obter(registro.substituidaPor!);
    if (registro.estado !== 'encerrada') throw new AcaoInvalida('A partida ainda não terminou.');
    if (registro.serie && !registro.serie.vencedora) {
      throw new AcaoInvalida('A série ainda não terminou: dispute a próxima queda.');
    }
    if (!registro.serie && registro.partida.desistencia) {
      throw new AcaoInvalida('Após um abandono, comece uma nova partida pelo menu.');
    }
    const serie = registro.config.serie ? this.novaSerie() : null;
    return this.lembrarChave(chave, this.substituir(registro, serie));
  }

  /** UC-S13, passo 5: preparar a próxima queda da série. */
  proximaQueda(id: string, chave?: string): Registro {
    const existente = this.porChave(chave);
    if (existente) return existente;
    const registro = this.obter(id);
    if (registro.estado === 'substituida') return this.obter(registro.substituidaPor!);
    const serie = registro.serie;
    if (!serie) throw new AcaoInvalida('Esta partida não faz parte de uma série.');
    if (registro.estado !== 'encerrada') throw new AcaoInvalida('A queda atual ainda está em andamento.');
    if (serie.vencedora) throw new AcaoInvalida('A série já terminou.');
    serie.numeroDaQueda++;
    return this.lembrarChave(chave, this.substituir(registro, serie));
  }

  /** Descarta mesas paradas há muito tempo. */
  limparExpiradas(agora = Date.now()): number {
    let removidas = 0;
    for (const [id, registro] of this.registros) {
      if (agora - registro.atualizadaEm > this.expiracaoMs) {
        this.registros.delete(id);
        removidas++;
      }
    }
    for (const [chave, id] of this.chaves) {
      if (!this.registros.has(id)) this.chaves.delete(chave);
    }
    return removidas;
  }

  // ---------------------------------------------------------------- internos

  private obterVigente(id: string, versao: unknown): Registro {
    const registro = this.obter(id);
    if (registro.estado === 'substituida') {
      throw new AcaoObsoleta('Esta mesa foi substituída por outra partida.');
    }
    if (registro.estado === 'encerrada') throw new AcaoInvalida('A partida já foi encerrada.');
    if (versao !== undefined && versao !== registro.partida.versao) throw new AcaoObsoleta();
    return registro;
  }

  /** Só substitui a mesa anterior depois que a nova está pronta (UC-I01, E1). */
  private substituir(anterior: Registro, serie: Serie | null): Registro {
    const novo = this.criarRegistro(anterior.config, serie);
    anterior.estado = 'substituida';
    anterior.substituidaPor = novo.id;
    return novo;
  }

  /** UC-I01: preparar mesa. */
  private criarRegistro(config: Configuracao, serie: Serie | null): Registro {
    const partida = new Partida({
      nomes: { sul: 'Você', ...NOMES_DOS_BOTS },
      bots: {
        norte: criarBot('pistoleiro'),
        leste: criarBot(config.nivel),
        oeste: criarBot(config.nivel),
      },
      aleatorio: this.aleatorio,
    });
    const registro: Registro = {
      id: randomUUID(),
      partida,
      config,
      serie,
      estado: 'ativa',
      substituidaPor: null,
      contabilizada: false,
      atualizadaEm: Date.now(),
    };
    this.registros.set(registro.id, registro);
    return registro;
  }

  private novaSerie(): Serie {
    return { id: randomUUID(), quedas: { nos: 0, eles: 0 }, numeroDaQueda: 1, vencedora: null, desistencia: false };
  }

  /** Marca a partida como encerrada e conta a queda na série uma única vez. */
  private atualizarEncerramento(registro: Registro): void {
    registro.atualizadaEm = Date.now();
    const partida = registro.partida;
    if (!partida.encerrada || registro.contabilizada) return;
    registro.estado = 'encerrada';
    registro.contabilizada = true;
    const serie = registro.serie;
    if (!serie || serie.vencedora) return;
    const vencedora = partida.vencedora!;
    serie.quedas[vencedora]++;
    if (partida.desistencia) {
      serie.vencedora = 'eles';
      serie.desistencia = true;
    } else if (serie.quedas[vencedora] >= 2) {
      serie.vencedora = vencedora;
    }
  }

  private porChave(chave: string | undefined): Registro | null {
    if (!chave) return null;
    const id = this.chaves.get(chave);
    if (!id) return null;
    const registro = this.registros.get(id);
    if (!registro) return null;
    // Se a mesa criada por esta chave já foi trocada, devolve a vigente.
    return registro.estado === 'substituida' && registro.substituidaPor
      ? this.obter(registro.substituidaPor)
      : registro;
  }

  private lembrarChave(chave: string | undefined, registro: Registro): Registro {
    if (chave) this.chaves.set(chave, registro.id);
    return registro;
  }
}
