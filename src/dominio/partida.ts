/**
 * Partida de Truco Paulista: a máquina de estados que implementa
 * UC-S02 (disputar partida), UC-S03 (jogar carta), UC-S04 (pedir aumento),
 * UC-S05 (responder pedido), UC-S06 (mão de onze), UC-S10 (abandono),
 * UC-I02 (preparar mão), UC-X01 (carta coberta) e UC-X02 (mão de ferro).
 *
 * A partida é autoritativa: toda ação é validada aqui. Uma ação rejeitada lança
 * `AcaoInvalida` sem alterar nada (pós-condições de falha dos casos de uso).
 */
import { type Aleatorio, criarBaralho, embaralhar } from './baralho.js';
import { type Carta, descreverCarta, mesmaCarta, valorManilha } from './carta.js';
import { type Jogada, type ResultadoVaza, apurarVaza, resultadoDaMao } from './apuracao.js';
import { VALOR_MAXIMO, nomeDoPedido, proximoValor } from './aposta.js';
import type { Bot, ContextoBot, DecisaoDeJogada, DecisaoOnze, Resposta, TipoMao } from './bot.js';
import { AcaoInvalida, FalhaNaPreparacao } from './erros.js';
import {
  type Dupla,
  type Posicao,
  HUMANO,
  POSICOES,
  abridorDaMao,
  anterior,
  duplaDe,
  ordemAPartirDe,
  outraDupla,
  parceiroDe,
  primeiroDaDuplaAPartirDe,
  primeiroDaDuplaApos,
  proxima,
  proximoPe,
} from './mesa.js';

export const PONTOS_PARA_VENCER = 12;

export type Fase =
  | 'decisao_onze'
  | 'vez'
  | 'pedido'
  | 'vaza_concluida'
  | 'mao_concluida'
  | 'encerrada';

export interface Pedido {
  readonly autor: Posicao;
  readonly dupla: Dupla;
  readonly valorProposto: number;
  /** Quem responde pela dupla desafiada. Para Nós, é sempre o humano. */
  readonly respondente: Posicao;
}

export interface VazaApurada {
  readonly jogadas: readonly Jogada[];
  readonly abridor: Posicao;
  readonly resultado: ResultadoVaza;
  readonly proximoAbridor: Posicao;
}

export type MotivoFimDaMao = 'vazas' | 'correu_aumento' | 'correu_onze';

export interface ResultadoMao {
  readonly vencedora: Dupla | null;
  readonly pontos: number;
  readonly motivo: MotivoFimDaMao;
}

export interface Mao {
  readonly numero: number;
  readonly pe: Posicao;
  readonly cortador: Posicao;
  readonly abridor: Posicao;
  readonly tipo: TipoMao;
  readonly vira: Carta;
  readonly cartas: Record<Posicao, Carta[]>;
  readonly vazas: VazaApurada[];
  mesa: Jogada[];
  abridorVaza: Posicao;
  vez: Posicao;
  valor: number;
  direitoAumento: Dupla | 'ambas' | null;
  pedido: Pedido | null;
  decisaoOnze: { readonly dupla: Dupla; readonly decisor: Posicao } | null;
  resultado: ResultadoMao | null;
}

export type TipoEvento = 'partida' | 'mao' | 'jogada' | 'pedido' | 'resposta' | 'vaza' | 'resultado';

/** O que aconteceu, em forma de código. A interface usa isso para escolher sons e efeitos. */
export type MarcaEvento =
  | 'inicio'
  | 'nova_mao'
  | 'vira'
  | 'mao_onze'
  | 'mao_ferro'
  | 'carta'
  | 'carta_coberta'
  | 'carta_cega'
  | 'pedido'
  | 'aceite'
  | 'contraproposta'
  | 'correu'
  | 'onze_jogar'
  | 'onze_correr'
  | 'revelacao'
  | 'vaza_nos'
  | 'vaza_eles'
  | 'vaza_empate'
  | 'proxima_vaza'
  | 'pontos_nos'
  | 'pontos_eles'
  | 'mao_empatada'
  | 'vitoria'
  | 'derrota'
  | 'abandono';

export interface EventoHistorico {
  readonly indice: number;
  readonly tipo: TipoEvento;
  readonly texto: string;
  readonly marca: MarcaEvento;
  /** Quem fez a ação, quando houver. */
  readonly autor?: Posicao;
  /** Frase curta dita em voz alta na mesa ("TRUCO!", "Aceito!"). */
  readonly fala?: string;
}

export type Agente =
  | { readonly tipo: 'humano'; readonly posicao: Posicao }
  | { readonly tipo: 'bot'; readonly posicao: Posicao }
  | { readonly tipo: 'transicao' }
  | { readonly tipo: 'nenhum' };

export interface OpcoesPartida {
  readonly nomes: Readonly<Record<Posicao, string>>;
  /** Bots de Leste, Norte e Oeste. Sul é o humano. */
  readonly bots: Readonly<Record<Exclude<Posicao, 'sul'>, Bot>>;
  readonly aleatorio: Aleatorio;
  /** Primeiro pé. Se omitido, é sorteado (UC-I01, passo 3). */
  readonly pe?: Posicao;
  /** Placar inicial, útil para testes de mão de onze e mão de ferro. */
  readonly placarInicial?: Readonly<Record<Dupla, number>>;
  /** Fonte do baralho já embaralhado. Permite simular distribuições inválidas nos testes. */
  readonly fonteDoBaralho?: () => Carta[];
}

const NOME_DUPLA: Record<Dupla, string> = { nos: 'Nós', eles: 'Eles' };
const ORDINAL = ['1ª', '2ª', '3ª'];
const TENTATIVAS_DE_DISTRIBUICAO = 3;

export class Partida {
  private readonly opcoes: OpcoesPartida;
  private _versao = 0;
  private _fase: Fase = 'vez';
  private _mao!: Mao;
  private readonly _placar: Record<Dupla, number>;
  private readonly _historico: EventoHistorico[] = [];
  private _vencedora: Dupla | null = null;
  private _desistencia = false;
  private _maosConcluidas = 0;
  private _maiorAumento: number | null = null;

  constructor(opcoes: OpcoesPartida) {
    this.opcoes = opcoes;
    this._placar = { nos: opcoes.placarInicial?.nos ?? 0, eles: opcoes.placarInicial?.eles ?? 0 };
    const pe = opcoes.pe ?? POSICOES[Math.floor(opcoes.aleatorio() * 4)]!;
    this.registrar('partida', `Nova partida no saloon! ${this.nome(pe)} foi sorteado para dar as cartas.`, 'inicio');
    this.iniciarMao(1, pe);
  }

  // ---------------------------------------------------------------- consultas

  get versao(): number {
    return this._versao;
  }
  get fase(): Fase {
    return this._fase;
  }
  get mao(): Readonly<Mao> {
    return this._mao;
  }
  get placar(): Readonly<Record<Dupla, number>> {
    return this._placar;
  }
  get historico(): readonly EventoHistorico[] {
    return this._historico;
  }
  get vencedora(): Dupla | null {
    return this._vencedora;
  }
  get desistencia(): boolean {
    return this._desistencia;
  }
  get maosConcluidas(): number {
    return this._maosConcluidas;
  }
  get maiorAumento(): number | null {
    return this._maiorAumento;
  }
  get encerrada(): boolean {
    return this._fase === 'encerrada';
  }

  nome(posicao: Posicao): string {
    return this.opcoes.nomes[posicao];
  }

  /** Quem precisa agir agora. */
  agente(): Agente {
    const mao = this._mao;
    switch (this._fase) {
      case 'decisao_onze':
        return this.agentePara(mao.decisaoOnze!.decisor);
      case 'vez':
        return this.agentePara(mao.vez);
      case 'pedido':
        return this.agentePara(mao.pedido!.respondente);
      case 'vaza_concluida':
      case 'mao_concluida':
        return { tipo: 'transicao' };
      case 'encerrada':
        return { tipo: 'nenhum' };
    }
  }

  /** Próximo valor que `posicao` pode pedir agora (UC-S04, pré-condições), ou `null`. */
  valorQuePodePedir(posicao: Posicao): number | null {
    const mao = this._mao;
    if (this._fase !== 'vez' || mao.vez !== posicao) return null;
    if (mao.tipo !== 'comum' || mao.pedido) return null;
    const dupla = duplaDe(posicao);
    if (mao.direitoAumento !== 'ambas' && mao.direitoAumento !== dupla) return null;
    return proximoValor(mao.valor);
  }

  /** Carta coberta só na 2ª ou 3ª vaza de mão comum ou de onze (UC-X01). */
  podeCobrir(posicao: Posicao): boolean {
    const mao = this._mao;
    return (
      this._fase === 'vez' &&
      mao.vez === posicao &&
      mao.tipo !== 'ferro' &&
      mao.vazas.length >= 1
    );
  }

  /** Respostas válidas para o pedido pendente (UC-S05, passo 1 e A3). */
  respostasPossiveis(posicao: Posicao): Resposta[] {
    const pedido = this._mao.pedido;
    if (this._fase !== 'pedido' || !pedido || pedido.respondente !== posicao) return [];
    return pedido.valorProposto < VALOR_MAXIMO ? ['aceitar', 'correr', 'aumentar'] : ['aceitar', 'correr'];
  }

  // ------------------------------------------------------------------- ações

  /** UC-S03 / UC-X01 / UC-X02: joga a carta na posição `indice` da mão. */
  jogarCarta(posicao: Posicao, indice: number, coberta = false): void {
    const mao = this._mao;
    if (this._fase === 'pedido') throw new AcaoInvalida('Há um pedido de aumento aguardando resposta.');
    if (this._fase !== 'vez') throw new AcaoInvalida('Não é momento de jogar cartas.');
    if (mao.vez !== posicao) throw new AcaoInvalida('Não é a sua vez.');
    const cartas = mao.cartas[posicao];
    if (!Number.isInteger(indice) || indice < 0 || indice >= cartas.length) {
      throw new AcaoInvalida('Essa carta não está disponível.');
    }
    if (coberta && !this.podeCobrir(posicao)) {
      throw new AcaoInvalida(
        mao.tipo === 'ferro'
          ? 'Na mão de ferro não se joga carta coberta.'
          : 'Carta coberta só é permitida a partir da segunda vaza.',
      );
    }

    const [carta] = cartas.splice(indice, 1);
    mao.mesa.push({ posicao, carta: carta!, coberta });
    this._versao++;

    if (mao.tipo === 'ferro') {
      this.registrar('jogada', `${this.nome(posicao)} baixou uma carta às cegas.`, 'carta_cega', { autor: posicao });
    } else if (coberta) {
      this.registrar('jogada', `${this.nome(posicao)} jogou uma carta coberta.`, 'carta_coberta', { autor: posicao });
    } else {
      this.registrar('jogada', `${this.nome(posicao)} jogou ${descreverCarta(carta!)}.`, 'carta', { autor: posicao });
    }

    if (mao.mesa.length < 4) {
      mao.vez = proxima(posicao);
    } else {
      this.apurarVazaAtual();
    }
  }

  /** UC-S04: pede o próximo valor da sequência 1 → 3 → 6 → 9 → 12. */
  pedirAumento(posicao: Posicao): void {
    const mao = this._mao;
    const valor = this.valorQuePodePedir(posicao);
    if (valor === null) {
      if (this._fase === 'pedido') throw new AcaoInvalida('Já existe um pedido pendente.');
      if (this._fase !== 'vez' || mao.vez !== posicao) throw new AcaoInvalida('Só é possível pedir na sua vez.');
      if (mao.tipo !== 'comum') throw new AcaoInvalida('Em mão de onze ou de ferro não há aumentos.');
      if (mao.valor >= VALOR_MAXIMO) throw new AcaoInvalida('A mão já vale 12.');
      throw new AcaoInvalida('Sua dupla não tem direito ao próximo aumento.');
    }
    const dupla = duplaDe(posicao);
    mao.pedido = { autor: posicao, dupla, valorProposto: valor, respondente: this.respondentePara(posicao) };
    this._fase = 'pedido';
    this._versao++;
    this.registrar(
      'pedido',
      `${this.nome(posicao)} pediu ${nomeDoPedido(valor).toUpperCase()}!`,
      'pedido',
      { autor: posicao, fala: `${nomeDoPedido(valor).toUpperCase()}!` },
    );
  }

  /** UC-S05 (e UC-S04, passo 4, quando quem responde é um bot). */
  responderPedido(posicao: Posicao, resposta: Resposta): void {
    const mao = this._mao;
    const pedido = mao.pedido;
    if (this._fase !== 'pedido' || !pedido) throw new AcaoInvalida('Não há pedido aguardando resposta.');
    if (pedido.respondente !== posicao) throw new AcaoInvalida('Não cabe a você responder este pedido.');
    if (!this.respostasPossiveis(posicao).includes(resposta)) {
      throw new AcaoInvalida('Essa resposta não está disponível para este pedido.');
    }

    const nomePedido = nomeDoPedido(pedido.valorProposto);
    this._versao++;

    if (resposta === 'correr') {
      this.registrar('resposta', `${this.nome(posicao)} correu do ${nomePedido}.`, 'correu', { autor: posicao, fala: 'Corro!' });
      this.encerrarMao(pedido.dupla, mao.valor, 'correu_aumento');
      return;
    }

    // Aceitar e aumentar confirmam o valor que estava pendente.
    mao.valor = pedido.valorProposto;
    this._maiorAumento = Math.max(this._maiorAumento ?? 0, mao.valor);

    if (resposta === 'aceitar') {
      mao.pedido = null;
      mao.direitoAumento = mao.valor < VALOR_MAXIMO ? duplaDe(posicao) : null;
      this._fase = 'vez';
      this.registrar('resposta', `${this.nome(posicao)} aceitou! A mão agora vale ${mao.valor}.`, 'aceite', {
        autor: posicao,
        fala: 'Desce!',
      });
      return;
    }

    const novoValor = proximoValor(mao.valor)!;
    mao.pedido = {
      autor: posicao,
      dupla: duplaDe(posicao),
      valorProposto: novoValor,
      respondente: this.respondentePara(posicao),
    };
    this.registrar(
      'resposta',
      `${this.nome(posicao)} aceitou o ${nomePedido} e pediu ${nomeDoPedido(novoValor).toUpperCase()}!`,
      'contraproposta',
      { autor: posicao, fala: `${nomeDoPedido(novoValor).toUpperCase()}!` },
    );
  }

  /** UC-S06 (Nós) e UC-S02 A1 (Eles): jogar a mão de onze por 3 ou correr dando 1. */
  decidirMaoDeOnze(posicao: Posicao, decisao: DecisaoOnze): void {
    const mao = this._mao;
    if (this._fase !== 'decisao_onze' || !mao.decisaoOnze) {
      throw new AcaoInvalida('Não há decisão de mão de onze pendente.');
    }
    if (mao.decisaoOnze.decisor !== posicao) throw new AcaoInvalida('Esta decisão não é sua.');
    if (decisao !== 'jogar' && decisao !== 'correr') throw new AcaoInvalida('Decisão inválida.');

    const dupla = mao.decisaoOnze.dupla;
    mao.decisaoOnze = null;
    this._versao++;
    if (decisao === 'jogar') {
      mao.valor = 3;
      this._fase = 'vez';
      this.registrar(
        'resposta',
        dupla === 'nos' ? 'Nós vamos jogar a mão de onze valendo 3 pontos.' : 'Eles vão jogar a mão de onze valendo 3 pontos.',
        'onze_jogar',
        { autor: posicao, fala: 'Vamos jogar!' },
      );
    } else {
      this.registrar(
        'resposta',
        dupla === 'nos' ? 'Nós corremos da mão de onze.' : 'Eles correram da mão de onze.',
        'onze_correr',
        { autor: posicao, fala: 'Corro!' },
      );
      this.encerrarMao(outraDupla(dupla), 1, 'correu_onze');
    }
  }

  /**
   * Faz a mesa andar um passo: aplica a ação de um bot ou conclui uma vaza/mão
   * já apurada. O cliente chama este método no ritmo da animação.
   */
  avancar(): void {
    const agente = this.agente();
    switch (agente.tipo) {
      case 'transicao':
        this.concluirTransicao();
        return;
      case 'bot':
        this.agirComoBot(agente.posicao);
        return;
      case 'humano':
        throw new AcaoInvalida('A mesa está aguardando a sua decisão.');
      case 'nenhum':
        throw new AcaoInvalida('A partida já foi encerrada.');
    }
  }

  /** UC-S10: a dupla Nós desiste e Eles vencem por abandono. */
  abandonar(): void {
    if (this.encerrada) throw new AcaoInvalida('A partida já foi encerrada.');
    this._mao.pedido = null;
    this._mao.decisaoOnze = null;
    this._vencedora = 'eles';
    this._desistencia = true;
    this._fase = 'encerrada';
    this._versao++;
    this.registrar(
      'resultado',
      `Nós abandonamos a mesa. Eles vencem por desistência (${this._placar.nos} × ${this._placar.eles}).`,
      'abandono',
    );
  }

  // ---------------------------------------------------------------- internos

  private agentePara(posicao: Posicao): Agente {
    return posicao === HUMANO ? { tipo: 'humano', posicao } : { tipo: 'bot', posicao };
  }

  /** Quem responde a um pedido feito por `autor` (UC-S04, passo 4; UC-S05). */
  private respondentePara(autor: Posicao): Posicao {
    return duplaDe(autor) === 'eles' ? HUMANO : primeiroDaDuplaApos('eles', autor);
  }

  private registrar(
    tipo: TipoEvento,
    texto: string,
    marca: MarcaEvento,
    extra: { autor?: Posicao; fala?: string } = {},
  ): void {
    this._historico.push({ indice: this._historico.length, tipo, texto, marca, ...extra });
  }

  /** UC-I02: embaralha, distribui três cartas por posição e revela a vira. */
  private iniciarMao(numero: number, pe: Posicao): void {
    const abridor = abridorDaMao(pe);
    const { cartas, vira } = this.distribuirComValidacao(abridor);
    const tipo: TipoMao =
      this._placar.nos === 11 && this._placar.eles === 11
        ? 'ferro'
        : this._placar.nos === 11 || this._placar.eles === 11
          ? 'onze'
          : 'comum';

    const cortador = anterior(pe);
    this._mao = {
      numero,
      pe,
      cortador,
      abridor,
      tipo,
      vira,
      cartas,
      vazas: [],
      mesa: [],
      abridorVaza: abridor,
      vez: abridor,
      valor: 1,
      direitoAumento: tipo === 'comum' ? 'ambas' : null,
      pedido: null,
      decisaoOnze: null,
      resultado: null,
    };

    this.registrar('mao', `Mão ${numero}: ${this.nome(pe)} é o pé e ${this.nome(cortador)} corta o baralho.`, 'nova_mao');
    this.registrar(
      'mao',
      `Vira: ${descreverCarta(vira)}. Manilhas: ${valorManilha(vira)}. ${this.nome(abridor)} abre a primeira vaza.`,
      'vira',
    );

    if (tipo === 'ferro') {
      this.registrar('mao', 'Mão de ferro! Onze a onze: todos jogam às cegas, valendo 1 ponto.', 'mao_ferro');
      this._fase = 'vez';
    } else if (tipo === 'onze') {
      const dupla: Dupla = this._placar.nos === 11 ? 'nos' : 'eles';
      const decisor = dupla === 'nos' ? HUMANO : primeiroDaDuplaAPartirDe('eles', abridor);
      this._mao.decisaoOnze = { dupla, decisor };
      this.registrar(
        'mao',
        `Mão de onze para ${NOME_DUPLA[dupla]}: jogar valendo 3 ou correr dando 1 ponto.`,
        'mao_onze',
      );
      this._fase = 'decisao_onze';
    } else {
      this._fase = 'vez';
    }
    this._versao++;
  }

  /** UC-I02, E1: refaz a distribuição inválida com o mesmo pé e placar. */
  private distribuirComValidacao(abridor: Posicao): { cartas: Record<Posicao, Carta[]>; vira: Carta } {
    for (let tentativa = 0; tentativa < TENTATIVAS_DE_DISTRIBUICAO; tentativa++) {
      const baralho = this.opcoes.fonteDoBaralho?.() ?? embaralhar(criarBaralho(), this.opcoes.aleatorio);
      const cartas: Record<Posicao, Carta[]> = { sul: [], leste: [], norte: [], oeste: [] };
      let topo = 0;
      for (let passagem = 0; passagem < 3; passagem++) {
        for (const posicao of ordemAPartirDe(abridor)) {
          const carta = baralho[topo++];
          if (carta) cartas[posicao].push(carta);
        }
      }
      const vira = baralho[topo];
      if (vira && distribuicaoValida(cartas, vira)) return { cartas, vira };
    }
    throw new FalhaNaPreparacao('Não foi possível distribuir as cartas corretamente. Tente preparar a mão novamente.');
  }

  /** UC-S02, passo 4: compara as cartas e publica o resultado da vaza. */
  private apurarVazaAtual(): void {
    const mao = this._mao;
    const apuracao = apurarVaza(mao.mesa, mao.vira);
    const numero = mao.vazas.length;
    mao.vazas.push({
      jogadas: [...mao.mesa],
      abridor: mao.abridorVaza,
      resultado: apuracao.resultado,
      proximoAbridor: apuracao.proximoAbridor,
    });

    if (mao.tipo === 'ferro') {
      const reveladas = mao.mesa.map((j) => `${this.nome(j.posicao)} ${descreverCarta(j.carta)}`).join(', ');
      this.registrar('vaza', `Cartas reveladas: ${reveladas}.`, 'revelacao');
    }
    if (apuracao.resultado === 'empate') {
      this.registrar(
        'vaza',
        apuracao.maiores.length === 0
          ? `${ORDINAL[numero]} vaza empatada: todas as cartas estavam cobertas.`
          : `Canga! ${ORDINAL[numero]} vaza empatada.`,
        'vaza_empate',
      );
    } else {
      this.registrar(
        'vaza',
        `${this.nome(apuracao.proximoAbridor)} fez a ${ORDINAL[numero]} vaza para ${NOME_DUPLA[apuracao.resultado]}.`,
        apuracao.resultado === 'nos' ? 'vaza_nos' : 'vaza_eles',
      );
    }

    const resultado = resultadoDaMao(mao.vazas.map((v) => v.resultado));
    if (resultado === null) {
      this._fase = 'vaza_concluida';
    } else {
      this.encerrarMao(resultado === 'empate' ? null : resultado, resultado === 'empate' ? 0 : mao.valor, 'vazas');
    }
  }

  /** UC-S02, passo 5: soma os pontos uma única vez e verifica o fim da partida. */
  private encerrarMao(vencedora: Dupla | null, pontos: number, motivo: MotivoFimDaMao): void {
    const mao = this._mao;
    mao.pedido = null;
    mao.decisaoOnze = null;
    mao.resultado = { vencedora, pontos: vencedora ? pontos : 0, motivo };
    this._maosConcluidas++;

    if (vencedora) {
      this._placar[vencedora] += pontos;
      const plural = pontos === 1 ? 'ponto' : 'pontos';
      this.registrar(
        'resultado',
        `${NOME_DUPLA[vencedora]} ${vencedora === 'nos' ? 'marcamos' : 'marcaram'} ${pontos} ${plural}. Placar: ${this._placar.nos} × ${this._placar.eles}.`,
        vencedora === 'nos' ? 'pontos_nos' : 'pontos_eles',
      );
    } else {
      this.registrar(
        'resultado',
        `Mão empatada: ninguém pontua. Placar: ${this._placar.nos} × ${this._placar.eles}.`,
        'mao_empatada',
      );
    }

    if (this._placar.nos >= PONTOS_PARA_VENCER || this._placar.eles >= PONTOS_PARA_VENCER) {
      this._vencedora = this._placar.nos >= PONTOS_PARA_VENCER ? 'nos' : 'eles';
      this._fase = 'encerrada';
      this.registrar(
        'resultado',
        this._vencedora === 'nos' ? 'Nós vencemos a partida!' : 'Eles venceram a partida.',
        this._vencedora === 'nos' ? 'vitoria' : 'derrota',
      );
    } else {
      this._fase = 'mao_concluida';
    }
  }

  private concluirTransicao(): void {
    const mao = this._mao;
    if (this._fase === 'vaza_concluida') {
      const ultima = mao.vazas[mao.vazas.length - 1]!;
      mao.mesa = [];
      mao.abridorVaza = ultima.proximoAbridor;
      mao.vez = ultima.proximoAbridor;
      this._fase = 'vez';
      this._versao++;
      this.registrar('vaza', `${this.nome(mao.vez)} abre a ${ORDINAL[mao.vazas.length]} vaza.`, 'proxima_vaza');
      return;
    }
    // mao_concluida: o pé gira e a próxima mão começa (UC-S02, passo 6).
    this.iniciarMao(mao.numero + 1, proximoPe(mao.pe));
  }

  /** Aplica a decisão de um bot. Uma decisão inválida é trocada por outra ação legal da mesma fase. */
  private agirComoBot(posicao: Posicao): void {
    const bot = this.opcoes.bots[posicao as Exclude<Posicao, 'sul'>];
    const mao = this._mao;
    const contexto = this.contextoDoBot(posicao);

    switch (this._fase) {
      case 'decisao_onze': {
        let decisao: DecisaoOnze;
        try {
          decisao = bot.decidirMaoDeOnze(contexto, [...mao.cartas[parceiroDe(posicao)]]);
        } catch {
          decisao = 'jogar';
        }
        this.decidirMaoDeOnze(posicao, decisao === 'correr' ? 'correr' : 'jogar');
        return;
      }
      case 'pedido': {
        let resposta: Resposta;
        try {
          resposta = bot.responderPedido(contexto);
        } catch {
          resposta = 'aceitar';
        }
        if (!this.respostasPossiveis(posicao).includes(resposta)) resposta = 'aceitar';
        this.responderPedido(posicao, resposta);
        return;
      }
      case 'vez': {
        if (mao.tipo === 'ferro') {
          // UC-X02, passo 3: os bots escolhem posições sem usar força, valor ou naipe.
          const indice = Math.floor(this.opcoes.aleatorio() * mao.cartas[posicao].length);
          this.jogarCarta(posicao, indice, false);
          return;
        }
        let decisao: DecisaoDeJogada | null = null;
        try {
          decisao = bot.escolherJogada(contexto);
        } catch {
          decisao = null;
        }
        const quantidade = mao.cartas[posicao].length;
        if (decisao?.tipo === 'pedir' && this.valorQuePodePedir(posicao) !== null) {
          this.pedirAumento(posicao);
        } else if (
          decisao?.tipo === 'carta' &&
          Number.isInteger(decisao.indice) &&
          decisao.indice >= 0 &&
          decisao.indice < quantidade &&
          (!decisao.coberta || this.podeCobrir(posicao))
        ) {
          this.jogarCarta(posicao, decisao.indice, decisao.coberta);
        } else {
          this.jogarCarta(posicao, Math.floor(this.opcoes.aleatorio() * quantidade), false);
        }
        return;
      }
      default:
        throw new AcaoInvalida('Nenhum bot precisa agir agora.');
    }
  }

  /** Só as cartas do próprio bot e as informações públicas (UC-S02, passo 3). */
  private contextoDoBot(posicao: Posicao): ContextoBot {
    const mao = this._mao;
    const abertas = (jogadas: readonly Jogada[]) => jogadas.filter((j) => !j.coberta).map((j) => j.carta);
    const pedido = mao.pedido;
    return {
      posicao,
      dupla: duplaDe(posicao),
      cartas: [...mao.cartas[posicao]],
      vira: mao.vira,
      tipoMao: mao.tipo,
      numeroVaza: mao.vazas.length,
      mesa: mao.mesa.map((j) => ({ posicao: j.posicao, carta: j.coberta ? null : j.carta })),
      resultadosVazas: mao.vazas.map((v) => v.resultado),
      cartasVistas: [...mao.vazas.flatMap((v) => abertas(v.jogadas)), ...abertas(mao.mesa)],
      valorMao: mao.valor,
      placar: { ...this._placar },
      podePedir: this.valorQuePodePedir(posicao),
      podeCobrir: this.podeCobrir(posicao),
      pedido: pedido
        ? {
            autor: pedido.autor,
            dupla: pedido.dupla,
            valorProposto: pedido.valorProposto,
            podeAumentar: pedido.valorProposto < VALOR_MAXIMO,
          }
        : null,
      aleatorio: this.opcoes.aleatorio,
    };
  }
}

/** Cada posição com três cartas, sem duplicatas, e a vira fora das cartas distribuídas. */
export function distribuicaoValida(cartas: Readonly<Record<Posicao, readonly Carta[]>>, vira: Carta): boolean {
  const todas = POSICOES.flatMap((p) => cartas[p]);
  if (POSICOES.some((p) => cartas[p].length !== 3)) return false;
  for (let i = 0; i < todas.length; i++) {
    if (mesmaCarta(todas[i]!, vira)) return false;
    for (let j = i + 1; j < todas.length; j++) {
      if (mesmaCarta(todas[i]!, todas[j]!)) return false;
    }
  }
  return true;
}
