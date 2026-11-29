/**
 * Efeitos sonoros sintetizados com a Web Audio API.
 * Nenhum arquivo de áudio é baixado: cada som é gerado na hora com
 * osciladores e ruído filtrado.
 */

const CHAVE_PREFERENCIA = 'truco.som';
const VOLUME_GERAL = 0.5;

class Sons {
  constructor() {
    this.ctx = null;
    this.mestre = null;
    this.bufferRuido = null;
    this.ligado = localStorage.getItem(CHAVE_PREFERENCIA) !== 'desligado';
  }

  /** Navegadores só liberam áudio depois de um clique ou tecla do usuário. */
  desbloquear() {
    const ctx = this.contexto();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  alternar() {
    this.ligado = !this.ligado;
    localStorage.setItem(CHAVE_PREFERENCIA, this.ligado ? 'ligado' : 'desligado');
    if (this.ligado) {
      this.desbloquear();
      this.tocar('clique');
    }
    return this.ligado;
  }

  /** Toca um efeito agora ou daqui a `atraso` segundos. */
  tocar(nome, atraso = 0) {
    if (!this.ligado || typeof this[nome] !== 'function') return;
    const ctx = this.contexto();
    if (!ctx || ctx.state !== 'running') return;
    try {
      this[nome](ctx.currentTime + 0.02 + atraso);
    } catch {
      // Um som que falha nunca deve atrapalhar o jogo.
    }
  }

  contexto() {
    if (this.ctx) return this.ctx;
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return null;
    this.ctx = new Contexto();
    this.mestre = this.ctx.createGain();
    this.mestre.gain.value = VOLUME_GERAL;
    this.mestre.connect(this.ctx.destination);
    // Dois segundos de ruído branco, reaproveitados por todos os sons.
    const tamanho = this.ctx.sampleRate * 2;
    this.bufferRuido = this.ctx.createBuffer(1, tamanho, this.ctx.sampleRate);
    const dados = this.bufferRuido.getChannelData(0);
    for (let i = 0; i < tamanho; i++) dados[i] = Math.random() * 2 - 1;
    return this.ctx;
  }

  // ------------------------------------------------------------ primitivas

  envelope(t, volume, ataque, duracao) {
    const ganho = this.ctx.createGain();
    ganho.gain.setValueAtTime(0.0001, t);
    ganho.gain.exponentialRampToValueAtTime(volume, t + ataque);
    ganho.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
    return ganho;
  }

  /** Nota com envelope; aceita deslize de frequência, vibrato e filtro passa-baixa. */
  tom(t, { freq, freqFim, duracao, tipo = 'sine', volume = 0.3, ataque = 0.005, vibrato = 0, passaBaixa = 0 }) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = tipo;
    osc.frequency.setValueAtTime(freq, t);
    if (freqFim) osc.frequency.exponentialRampToValueAtTime(freqFim, t + duracao);
    if (vibrato) {
      const lfo = ctx.createOscillator();
      const profundidade = ctx.createGain();
      lfo.frequency.value = 5.5;
      profundidade.gain.value = vibrato;
      lfo.connect(profundidade).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + duracao + 0.05);
    }
    let saida = osc;
    if (passaBaixa) {
      const filtro = ctx.createBiquadFilter();
      filtro.type = 'lowpass';
      filtro.frequency.value = passaBaixa;
      saida = saida.connect(filtro);
    }
    saida.connect(this.envelope(t, volume, ataque, duracao)).connect(this.mestre);
    osc.start(t);
    osc.stop(t + duracao + 0.05);
  }

  /** Ruído filtrado: papel, poeira, estampido. */
  ruido(t, { duracao, volume = 0.3, filtro = 'bandpass', freq = 3000, freqFim, q = 1, ataque = 0.002 }) {
    const ctx = this.ctx;
    const fonte = ctx.createBufferSource();
    fonte.buffer = this.bufferRuido;
    const f = ctx.createBiquadFilter();
    f.type = filtro;
    f.frequency.setValueAtTime(freq, t);
    if (freqFim) f.frequency.exponentialRampToValueAtTime(freqFim, t + duracao);
    f.Q.value = q;
    fonte.connect(f).connect(this.envelope(t, volume, ataque, duracao)).connect(this.mestre);
    fonte.start(t, Math.random());
    fonte.stop(t + duracao + 0.05);
  }

  /** Tilintar metálico: parciais inarmônicas como numa moeda ou espora. */
  tilintar(t, freq, volume = 0.12) {
    this.tom(t, { freq, duracao: 0.28, volume, tipo: 'sine' });
    this.tom(t, { freq: freq * 2.76, duracao: 0.16, volume: volume * 0.5 });
    this.tom(t, { freq: freq * 5.4, duracao: 0.08, volume: volume * 0.25 });
  }

  /** Batida seca em madeira. */
  madeira(t, freq = 420, volume = 0.25) {
    this.tom(t, { freq, freqFim: freq * 0.6, duracao: 0.07, tipo: 'triangle', volume });
    this.ruido(t, { duracao: 0.03, volume: volume * 0.6, filtro: 'bandpass', freq: freq * 4, q: 2 });
  }

  // ------------------------------------------------------------ efeitos do jogo

  clique(t) {
    this.madeira(t, 620, 0.18);
  }

  /** Carta batendo no couro da mesa. */
  carta(t) {
    this.ruido(t, { duracao: 0.09, volume: 0.45, freq: 2400, freqFim: 5200, q: 0.8 });
    this.tom(t, { freq: 190, freqFim: 90, duracao: 0.06, tipo: 'triangle', volume: 0.16 });
  }

  /** Carta coberta: mais abafada. */
  cartaCoberta(t) {
    this.ruido(t, { duracao: 0.13, volume: 0.35, filtro: 'lowpass', freq: 1300, freqFim: 500 });
    this.tom(t, { freq: 140, freqFim: 70, duracao: 0.08, tipo: 'triangle', volume: 0.14 });
  }

  /** Embaralhar e distribuir. */
  embaralhar(t) {
    for (let i = 0; i < 11; i++) {
      const instante = t + i * 0.038 + Math.random() * 0.012;
      this.ruido(instante, { duracao: 0.045, volume: 0.16 + Math.random() * 0.12, freq: 2800 + Math.random() * 2400, q: 1.6 });
    }
    this.carta(t + 0.5);
  }

  /** TRUCO! Um tiro de revólver com ricochete. */
  tiro(t) {
    this.ruido(t, { duracao: 0.4, volume: 0.95, filtro: 'lowpass', freq: 7000, freqFim: 280, q: 0.7, ataque: 0.001 });
    this.tom(t, { freq: 120, freqFim: 38, duracao: 0.32, tipo: 'sine', volume: 0.85, ataque: 0.001 });
    this.tom(t + 0.11, { freq: 2700, freqFim: 820, duracao: 0.6, tipo: 'sine', volume: 0.13, vibrato: 30 });
    this.ruido(t + 0.2, { duracao: 0.7, volume: 0.12, filtro: 'lowpass', freq: 900, freqFim: 180 });
  }

  /** Aceite: badalada de sino. */
  aceitar(t) {
    this.tom(t, { freq: 1318, duracao: 0.55, tipo: 'triangle', volume: 0.2 });
    this.tom(t, { freq: 2636, duracao: 0.25, volume: 0.05 });
    this.tom(t + 0.13, { freq: 1760, duracao: 0.7, tipo: 'triangle', volume: 0.2 });
    this.tom(t + 0.13, { freq: 3520, duracao: 0.3, volume: 0.04 });
  }

  /** Correr: assobio descendo e cascos fugindo. */
  correr(t) {
    this.tom(t, { freq: 1500, freqFim: 260, duracao: 0.65, tipo: 'sine', volume: 0.18 });
    for (let i = 0; i < 4; i++) this.madeira(t + 0.55 + i * 0.12, 300 - i * 20, 0.2 - i * 0.04);
  }

  /** Tambores de tensão: mão de onze e mão de ferro. */
  tambores(t) {
    [0, 0.26, 0.52].forEach((atraso, i) => {
      this.tom(t + atraso, { freq: 150, freqFim: 55, duracao: 0.4, tipo: 'sine', volume: 0.45 + i * 0.15, ataque: 0.002 });
      this.ruido(t + atraso, { duracao: 0.08, volume: 0.15, filtro: 'lowpass', freq: 600 });
    });
  }

  vazaNos(t) {
    this.tilintar(t, 2200);
    this.tilintar(t + 0.09, 2650);
  }

  vazaEles(t) {
    this.madeira(t, 200, 0.35);
    this.madeira(t + 0.11, 160, 0.25);
  }

  canga(t) {
    this.madeira(t, 330, 0.25);
    this.madeira(t + 0.1, 330, 0.25);
  }

  /** Revelação da mão de ferro: cartas virando juntas. */
  revelacao(t) {
    for (let i = 0; i < 4; i++) this.ruido(t + i * 0.06, { duracao: 0.07, volume: 0.25, freq: 3500, freqFim: 1500, q: 1.2 });
  }

  /** Pontos para Nós: chuva de moedas. */
  pontosNos(t) {
    for (let i = 0; i < 6; i++) this.tilintar(t + i * 0.07 + Math.random() * 0.02, 1900 + Math.random() * 1300, 0.09);
  }

  /** Pontos para Eles: dois toques graves. */
  pontosEles(t) {
    this.tom(t, { freq: 220, duracao: 0.3, tipo: 'triangle', volume: 0.25 });
    this.tom(t + 0.22, { freq: 165, duracao: 0.5, tipo: 'triangle', volume: 0.25 });
  }

  /** Sua vez: espora tilintando de leve. */
  suaVez(t) {
    this.tilintar(t, 3300, 0.05);
    this.tilintar(t + 0.06, 3700, 0.04);
    this.tilintar(t + 0.12, 3500, 0.035);
  }

  /** Vitória: fanfarra de metais. */
  vitoria(t) {
    const notas = [
      [523, 0.14], [659, 0.14], [784, 0.14], [1047, 0.42],
      [784, 0.14], [880, 0.14], [1047, 0.9],
    ];
    let instante = t;
    for (const [freq, duracao] of notas) {
      this.tom(instante, { freq, duracao: duracao + 0.08, tipo: 'sawtooth', volume: 0.12, ataque: 0.02, passaBaixa: 2600 });
      this.tom(instante, { freq: freq / 2, duracao: duracao + 0.08, tipo: 'triangle', volume: 0.08, ataque: 0.02 });
      instante += duracao;
    }
    this.tom(instante - 0.9, { freq: 659, duracao: 0.98, tipo: 'sawtooth', volume: 0.07, ataque: 0.02, passaBaixa: 2200 });
    this.pontosNos(instante - 0.2);
  }

  /** Derrota: gaita triste descendo em tom menor. */
  derrota(t) {
    const notas = [[659, 0.32], [587, 0.32], [523, 0.32], [494, 0.32], [440, 1.1]];
    let instante = t;
    notas.forEach(([freq, duracao], i) => {
      const ultima = i === notas.length - 1;
      this.tom(instante, { freq, duracao: duracao + 0.05, tipo: 'sawtooth', volume: 0.1, ataque: 0.04, vibrato: ultima ? 9 : 3, passaBaixa: 1400 });
      this.tom(instante, { freq: freq * 1.5, duracao: duracao + 0.05, tipo: 'triangle', volume: 0.03, ataque: 0.04 });
      instante += duracao;
    });
  }
}

export const sons = new Sons();

/** Qual som toca para cada marca de evento vinda do servidor. */
export const SOM_DO_EVENTO = {
  nova_mao: 'embaralhar',
  mao_onze: 'tambores',
  mao_ferro: 'tambores',
  carta: 'carta',
  carta_coberta: 'cartaCoberta',
  carta_cega: 'cartaCoberta',
  pedido: 'tiro',
  contraproposta: 'tiro',
  aceite: 'aceitar',
  onze_jogar: 'aceitar',
  correu: 'correr',
  onze_correr: 'correr',
  revelacao: 'revelacao',
  vaza_nos: 'vazaNos',
  vaza_eles: 'vazaEles',
  vaza_empate: 'canga',
  pontos_nos: 'pontosNos',
  pontos_eles: 'pontosEles',
};
