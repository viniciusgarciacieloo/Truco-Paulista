/**
 * Controlador da interface. O servidor decide tudo; aqui só mostramos a visão
 * recebida, enviamos as ações do jogador e pedimos à mesa que ande no ritmo
 * das animações (POST /avancar).
 */
import { chamar, novaChave } from './api.js';
import { descreverCarta, escapar, htmlCarta, htmlVersosMini, svgAvatar } from './desenho.js';
import { SOM_DO_EVENTO, sons } from './sons.js';

const $ = (seletor) => document.querySelector(seletor);
const CHAVE_SESSAO = 'truco.partidaId';
const NOME_NIVEL = { novato: 'Novato', pistoleiro: 'Pistoleiro', xerife: 'Xerife' };
const NOME_TIPO = { comum: 'Comum', onze: 'Mão de onze', ferro: 'Mão de ferro' };
const PROXIMO_PEDIDO = { 1: 'TRUCO!', 3: 'SEIS!', 6: 'NOVE!', 9: 'DOZE!', 12: 'DOZE!' };
const NOME_AUMENTO = { 3: 'Truco (3)', 6: 'Seis', 9: 'Nove', 12: 'Doze' };
const ATRASOS = { vez: 900, pedido: 1400, decisao_onze: 1400, vaza_concluida: 1700, mao_concluida: 2600 };
const RITMO = new URLSearchParams(location.search).has('rapido') ? 0.15 : 1;
const CHAVE_EFEITOS = 'truco.efeitosReduzidos';
const campoEfeitos = $('#campo-efeitos-reduzidos');
const preferenciaMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const ordemDaMesa = ['sul', 'leste', 'norte', 'oeste'];

campoEfeitos.checked = localStorage.getItem(CHAVE_EFEITOS) === 'sim';
document.documentElement.classList.toggle('efeitos-reduzidos', campoEfeitos.checked);
campoEfeitos.addEventListener('change', () => {
  localStorage.setItem(CHAVE_EFEITOS, campoEfeitos.checked ? 'sim' : 'nao');
  document.documentElement.classList.toggle('efeitos-reduzidos', campoEfeitos.checked);
  if (campoEfeitos.checked) concluirDistribuicao();
});
preferenciaMovimento.addEventListener('change', (evento) => {
  if (evento.matches) concluirDistribuicao();
});
window.addEventListener('resize', concluirDistribuicao);

const estado = {
  partida: null,
  pausas: new Set(),
  timer: null,
  ocupado: false,
  distribuicao: null,
  ultimoEvento: -1,
  timerPedido: null,
  resultadoMostradoDe: null,
  timerResultado: null,
  chaveEntrada: novaChave(),
  confirmar: null,
};

// ================================================================= TELA INICIAL

const form = $('#form-entrada');
const botaoSentar = $('#botao-sentar');
const erroEntrada = $('#erro-entrada');

form.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  if (botaoSentar.disabled) return; // UC-R01 E1: segunda confirmação é desconsiderada
  erroEntrada.hidden = true;
  botaoSentar.disabled = true;
  botaoSentar.textContent = 'Puxando a cadeira…';
  try {
    const partida = await chamar('POST', '/partidas', {
      nome: $('#campo-nome').value,
      nivel: form.elements.nivel.value,
      serie: $('#campo-serie').checked,
      chave: estado.chaveEntrada,
    });
    estado.chaveEntrada = novaChave();
    entrarNaMesa(partida);
    sons.tocar('embaralhar');
  } catch (erro) {
    // Os dados preenchidos continuam no formulário para nova tentativa.
    erroEntrada.textContent = erro.message;
    erroEntrada.hidden = false;
  } finally {
    botaoSentar.disabled = false;
    botaoSentar.textContent = 'Sentar à mesa';
  }
});

$('#botao-regras-inicio').addEventListener('click', () => abrirRegras());

function mostrarTela(qual) {
  $('#tela-inicial').hidden = qual !== 'inicial';
  $('#tela-mesa').hidden = qual !== 'mesa';
}

function voltarAoMenu(mensagem) {
  clearTimeout(estado.timer);
  clearTimeout(estado.timerResultado);
  removerDistribuicao();
  sessionStorage.removeItem(CHAVE_SESSAO);
  const config = estado.partida?.config;
  if (config) {
    $('#campo-nome').value = config.nome === 'Forasteiro' ? '' : config.nome;
    form.elements.nivel.value = config.nivel;
    $('#campo-serie').checked = config.serie;
  }
  estado.partida = null;
  fecharTodosOsModais();
  mostrarTela('inicial');
  if (mensagem) {
    erroEntrada.textContent = mensagem;
    erroEntrada.hidden = false;
  }
}

// ================================================================= MESA

function entrarNaMesa(partida, opcoes) {
  mostrarTela('mesa');
  aplicar(partida, opcoes);
}

function aplicar(partida, { embaralhar = true } = {}) {
  const anterior = estado.partida;
  if (!anterior || anterior.id !== partida.id) {
    estado.ultimoEvento = -1;
    estado.resultadoMostradoDe = null;
    clearTimeout(estado.timerResultado);
    sessionStorage.setItem(CHAVE_SESSAO, partida.id);
  }
  estado.partida = partida;
  const mesmaMesa = anterior && anterior.id === partida.id ? anterior : null;
  const novaMao = mesmaMesa?.mao.numero !== partida.mao.numero;
  if (novaMao || partida.estado !== 'ativa') removerDistribuicao();
  const distribuir = novaMao && embaralhar && partida.estado === 'ativa'
    && !campoEfeitos.checked && !preferenciaMovimento.matches && typeof Element.prototype.animate === 'function'
    && partida.mao.mesa.length === 0 && ordemDaMesa.every((posicao) => partida.jogadores[posicao].cartas === 3);
  if (distribuir) {
    const area = $('.area-mesa');
    const camada = document.createElement('div');
    camada.className = 'distribuicao-cartas';
    camada.setAttribute('aria-hidden', 'true');
    estado.distribuicao = camada;
    area.classList.add('distribuindo');
    area.appendChild(camada);
  }
  renderizar(partida, mesmaMesa);
  if (distribuir) animarDistribuicao(partida);
  if (!estado.distribuicao && mesmaMesa && vezDoJogador(partida) && !vezDoJogador(mesmaMesa)) sons.tocar('suaVez', 0.35);
  agendar();
}

const vezDoJogador = (p) => p.fase === 'vez' && p.aguardando.tipo === 'voce';

/** A mesa anda sozinha quando é a vez de um bot ou depois de uma vaza/mão. */
function agendar() {
  clearTimeout(estado.timer);
  const p = estado.partida;
  if (!p || !p.acoes.avancar || estado.pausas.size > 0 || estado.ocupado || estado.distribuicao) return;
  estado.timer = setTimeout(() => enviar('avancar'), (ATRASOS[p.fase] ?? ATRASOS.vez) * RITMO);
}

async function enviar(rota, corpo = {}) {
  const p = estado.partida;
  if (!p || estado.ocupado || estado.distribuicao) return;
  estado.ocupado = true;
  clearTimeout(estado.timer);
  try {
    const nova = await chamar('POST', `/partidas/${p.id}/${rota}`, { versao: p.versao, ...corpo });
    estado.ocupado = false;
    aplicar(nova);
  } catch (erro) {
    estado.ocupado = false;
    if (erro.status === 404) {
      voltarAoMenu('Esta mesa não existe mais. Comece uma nova partida.');
      return;
    }
    if (erro.partida) aplicar(erro.partida);
    // Um "avançar" repetido é só uma resposta atrasada: a visão nova já basta.
    if (!(rota === 'avancar' && erro.status === 409)) avisar(erro.message);
    if (!erro.partida) setTimeout(agendar, 2000);
  }
}

function pausar(motivo) {
  estado.pausas.add(motivo);
  clearTimeout(estado.timer);
}

function retomar(motivo) {
  estado.pausas.delete(motivo);
  agendar();
}

// ----------------------------------------------------------------- desenho da mesa

const nomeDe = (p, posicao) => (posicao === 'sul' ? 'Você' : p.jogadores[posicao].nome);

function renderizar(p, anterior) {
  renderizarHistorico(p);
  renderizarPlacar(p, anterior);
  renderizarFicha(p);
  renderizarAssentos(p, anterior);
  renderizarCentro(p, anterior);
  renderizarMao(p, anterior);
  if (!estado.distribuicao) renderizarModais(p);
  const aviso = $('#aviso-mesa');
  const texto = estado.distribuicao ? 'Embaralhando e distribuindo as cartas…' : textoDoAviso(p);
  if (aviso.textContent !== texto) aviso.textContent = texto;
  aviso.classList.toggle('destaque', !estado.distribuicao && p.aguardando.tipo === 'voce');
}

document.querySelectorAll('.placar strong').forEach((placar) => {
  placar.addEventListener('animationend', () => placar.classList.remove('pulsar'));
});

function renderizarPlacar(p, anterior) {
  for (const dupla of ['nos', 'eles']) {
    const el = $(`#placar-${dupla}`);
    if (anterior?.placar[dupla] === p.placar[dupla]) continue;
    el.textContent = p.placar[dupla];
    el.classList.toggle('pulsar', Boolean(anterior));
  }
  const serie = $('#serie-info');
  serie.hidden = !p.serie;
  if (p.serie) {
    serie.textContent = `Queda ${p.serie.numeroDaQueda} · Quedas: Nós ${p.serie.quedas.nos} × ${p.serie.quedas.eles} Eles`;
  }
}

function renderizarFicha(p) {
  $('#info-mao').textContent = p.mao.numero;
  const valor = $('#info-valor');
  valor.textContent = p.mao.valor;
  valor.classList.toggle('valor-alto', p.mao.valor >= 3);
  $('#info-tipo').textContent = NOME_TIPO[p.mao.tipo];
  $('#info-nivel').textContent = NOME_NIVEL[p.config.nivel];
  const camaras = document.querySelectorAll('#tambor .camara');
  camaras.forEach((camara, i) => {
    camara.className = `camara ${p.mao.vazas[i] ?? ''}`;
  });
}

function renderizarAssentos(p, anterior) {
  for (const posicao of ['norte', 'oeste', 'leste', 'sul']) {
    const el = document.querySelector(`.assento[data-posicao="${posicao}"]`);
    const jogador = p.jogadores[posicao];
    if (!anterior) {
      const etiqueta = posicao === 'sul'
        ? '<span class="etiqueta etiqueta-voce">você</span>'
        : posicao === 'norte' ? '<span class="etiqueta etiqueta-parceiro">parceiro</span>' : '';
      el.className = `assento assento-${posicao} dupla-${jogador.dupla}`;
      el.innerHTML = `
        <div class="avatar-moldura">
          <div class="avatar">${svgAvatar(posicao)}</div>
          <span class="marca-pe" title="Pé da mão" hidden>PÉ</span>
        </div>
        <div class="placa-nome">${escapar(jogador.nome)} ${etiqueta}</div>
        ${posicao !== 'sul' ? htmlVersosMini(jogador.cartas) : ''}`;
    } else if (posicao !== 'sul' && jogador.cartas !== anterior.jogadores[posicao].cartas) {
      el.querySelector('.versos-mini').outerHTML = htmlVersosMini(jogador.cartas);
    }
    const naVez = !estado.distribuicao && p.aguardando.posicao === posicao;
    el.classList.toggle('na-vez', naVez);
    el.querySelector('.avatar').classList.toggle('pensando', naVez && p.aguardando.tipo === 'bot');
    el.querySelector('.marca-pe').hidden = p.mao.pe !== posicao;
  }
}

function renderizarCentro(p, anterior) {
  const mesmaMao = anterior?.mao.numero === p.mao.numero;
  if (!mesmaMao) {
    $('#vira').innerHTML = htmlCarta(p.mao.vira);
    $('#manilha-info').innerHTML = `<span>Manilha</span><strong>${p.mao.manilha}</strong>`;
  }

  for (const slot of document.querySelectorAll('.slot-jogada')) {
    const posicao = slot.dataset.slot;
    const jogada = p.mao.mesa.find((j) => j.posicao === posicao);
    if (!jogada) {
      if (slot.firstChild) slot.replaceChildren();
      continue;
    }
    const anteriorNoSlot = mesmaMao && anterior.mao.mesa.find((j) => j.posicao === posicao);
    const novaCarta = !anteriorNoSlot || p.jogadores[posicao].cartas !== anterior.jogadores[posicao].cartas;
    if (novaCarta || anteriorNoSlot.oculta !== jogada.oculta) {
      const animacao = novaCarta ? `entrando-${posicao}` : 'revelando';
      slot.innerHTML = htmlCarta(jogada.carta, `${animacao}${jogada.coberta ? ' coberta-marca' : ''}`);
    }
    slot.firstElementChild.classList.toggle('vencedora', p.mao.vencedoraVaza === posicao);
  }
}

function animarDistribuicao(partida) {
  const camada = estado.distribuicao;
  const limites = camada.getBoundingClientRect();
  const mesa = $('.mesa-tampo').getBoundingClientRect();
  const origemX = mesa.left + mesa.width / 2;
  const origemY = mesa.top + mesa.height / 2;
  const tempoEmbaralhar = 460;
  const intervalo = 95;
  const tempoVoo = 320;

  camada.innerHTML = `<div class="baralho-central">${htmlCarta(null, 'monte-central')}
    ${htmlCarta(null, 'pacote-esquerdo')}${htmlCarta(null, 'pacote-direito')}</div>`;
  const baralho = camada.firstElementChild;
  baralho.style.left = `${origemX - limites.left}px`;
  baralho.style.top = `${origemY - limites.top}px`;
  baralho.style.setProperty('--tempo-embaralhar', `${tempoEmbaralhar}ms`);
  const larguraDaCarta = baralho.offsetWidth;

  const primeiraPosicao = ordemDaMesa.indexOf(partida.mao.abridor);
  const ordem = [...ordemDaMesa.slice(primeiraPosicao), ...ordemDaMesa.slice(0, primeiraPosicao)];
  const destinos = ordem.map((posicao) => [...document.querySelectorAll(posicao === 'sul'
    ? '#mao-jogador .carta-mao'
    : `.assento[data-posicao="${posicao}"] .versos-mini span`)].map((elemento) => ({
    elemento, limites: elemento.getBoundingClientRect(),
  })));
  const destinoDaVira = $('#vira').getBoundingClientRect();

  function enviarCarta(alvo, atraso, aoChegar) {
    const x = alvo.left + alvo.width / 2 - origemX;
    const y = alvo.top + alvo.height / 2 - origemY;
    const escala = Math.min(1, alvo.width / larguraDaCarta);
    baralho.insertAdjacentHTML('beforeend', htmlCarta(null, 'carta-em-voo'));
    const carta = baralho.lastElementChild;
    carta.animate([
      { transform: 'translate(0, 0)', opacity: 0 },
      { opacity: 1, offset: 0.16 },
      { transform: `translate(${x}px, ${y}px) scale(${escala})`, opacity: 1 },
    ], { delay: atraso, duration: tempoVoo, easing: 'ease-in-out', fill: 'both' }).onfinish = () => {
      carta.remove();
      if (estado.distribuicao === camada) aoChegar();
    };
  }

  let atraso = tempoEmbaralhar;
  for (let volta = 0; volta < 3; volta++) {
    for (const mao of destinos) {
      const destino = mao[volta];
      enviarCarta(destino.limites, atraso, () => destino.elemento.classList.add('entregue'));
      atraso += intervalo;
    }
  }
  enviarCarta(destinoDaVira, atraso - intervalo + tempoVoo + 45, () => {
    concluirDistribuicao();
    $('#vira .carta').animate([
      { transform: 'rotate(8deg) rotateY(90deg)' },
      { transform: 'rotate(8deg)' },
    ], { duration: 200, easing: 'ease-out' });
  });
}

function removerDistribuicao() {
  const camada = estado.distribuicao;
  if (!camada) return;
  estado.distribuicao = null;
  camada.getAnimations({ subtree: true }).forEach((animacao) => animacao.cancel());
  camada.remove();
  const area = $('.area-mesa');
  area.classList.remove('distribuindo');
  area.querySelectorAll('.entregue').forEach((carta) => carta.classList.remove('entregue'));
}

function concluirDistribuicao() {
  if (!estado.distribuicao) return;
  removerDistribuicao();
  const partida = estado.partida;
  if (!partida) return;
  renderizar(partida, partida);
  if (vezDoJogador(partida)) sons.tocar('suaVez');
  agendar();
}

function renderizarMao(p, anterior) {
  const mao = $('#mao-jogador');
  const podeJogar = p.acoes.jogar && !estado.distribuicao;
  const podeCobrir = p.acoes.cobrir && !estado.distribuicao;
  mao.classList.toggle('sua-vez', podeJogar);
  const coberta = $('#campo-coberta');
  $('#opcao-coberta').hidden = !podeCobrir;
  if (!podeCobrir) coberta.checked = false;
  mao.classList.toggle('modo-coberta', coberta.checked);

  if (anterior?.mao.numero !== p.mao.numero || anterior.mao.minhasCartas.length !== p.mao.minhasCartas.length) {
    mao.innerHTML = p.mao.minhasCartas
      .map(({ indice, carta }) => `
        <button class="carta-mao" type="button" data-indice="${indice}"
          aria-label="${carta ? `Jogar ${escapar(descreverCarta(carta))}` : `Jogar a carta da posição ${indice + 1}, às cegas`}">
          ${htmlCarta(carta)}
        </button>`)
      .join('');
  }
  for (const botao of mao.children) botao.disabled = !podeJogar;

  const truco = $('#botao-truco');
  truco.disabled = !p.acoes.pedir || Boolean(estado.distribuicao);
  truco.textContent = p.acoes.pedir ? `${p.acoes.pedir.nome.toUpperCase()}!` : PROXIMO_PEDIDO[p.mao.valor] ?? 'TRUCO!';
}

$('#mao-jogador').addEventListener('click', (evento) => {
  const botao = evento.target.closest('.carta-mao');
  if (!botao || botao.disabled) return;
  const coberta = $('#campo-coberta').checked && !$('#opcao-coberta').hidden;
  enviar('jogadas', { indice: Number(botao.dataset.indice), coberta });
});

$('#campo-coberta').addEventListener('change', (e) => {
  $('#mao-jogador').classList.toggle('modo-coberta', e.target.checked);
});

$('#botao-truco').addEventListener('click', () => enviar('aumentos'));

function renderizarHistorico(p) {
  const lista = $('#historico');
  const primeiraVez = estado.ultimoEvento === -1;
  if (primeiraVez) lista.replaceChildren();
  const novosEventos = p.historico.filter((evento) => evento.indice > estado.ultimoEvento);
  if (novosEventos.length === 0) return;

  const acompanhaFim = primeiraVez || lista.scrollHeight - lista.scrollTop - lista.clientHeight <= 16;
  const primeiroIndice = p.historico[0].indice;
  while (lista.firstElementChild && Number(lista.firstElementChild.dataset.indice) < primeiroIndice) {
    lista.firstElementChild.remove();
  }

  const itens = document.createDocumentFragment();
  let atraso = 0;
  for (const evento of novosEventos) {
    const item = document.createElement('li');
    item.dataset.indice = evento.indice;
    item.className = `ev-${evento.tipo}`;
    item.textContent = evento.texto;
    itens.appendChild(item);
    if (!primeiraVez) {
      if (evento.fala && evento.autor) mostrarBalao(evento.autor, evento.fala);
      const som = SOM_DO_EVENTO[evento.marca];
      if (som) {
        sons.tocar(som, atraso);
        atraso += som === 'embaralhar' ? 0.7 : 0.32;
      }
    }
  }
  lista.appendChild(itens);
  if (acompanhaFim) requestAnimationFrame(() => { lista.scrollTop = lista.scrollHeight; });
  estado.ultimoEvento = novosEventos.at(-1).indice;
}

function mostrarBalao(posicao, fala) {
  const assento = document.querySelector(`.assento[data-posicao="${posicao}"]`);
  if (!assento) return;
  assento.querySelectorAll('.balao').forEach((b) => b.remove());
  const balao = document.createElement('div');
  balao.className = 'balao';
  balao.textContent = fala;
  assento.appendChild(balao);
  setTimeout(() => balao.remove(), 2400);
}

function ultimoEventoDoTipo(p, ...tipos) {
  for (let i = p.historico.length - 1; i >= 0; i--) {
    if (tipos.includes(p.historico[i].tipo)) return p.historico[i].texto;
  }
  return '';
}

function textoDoAviso(p) {
  const m = p.mao;
  switch (p.fase) {
    case 'vez':
      if (m.vez === 'sul') {
        if (m.tipo === 'ferro') return 'Sua vez! Escolha uma carta às cegas.';
        return p.acoes.pedir
          ? `Sua vez! Jogue uma carta ou peça ${p.acoes.pedir.nome}.`
          : 'Sua vez! Escolha uma carta.';
      }
      return `${nomeDe(p, m.vez)} está pensando…`;
    case 'pedido': {
      const pedido = `${nomeDe(p, m.pedido.autor)} pediu ${m.pedido.nome.toUpperCase()}!`;
      return m.pedido.respondente === 'sul' ? `${pedido} Responda pela dupla.` : `${pedido} ${nomeDe(p, m.pedido.respondente)} está decidindo…`;
    }
    case 'decisao_onze':
      return m.decisaoOnze.decisor === 'sul'
        ? 'Mão de onze! Decida se Nós jogamos ou corremos.'
        : `Mão de onze para Eles. ${nomeDe(p, m.decisaoOnze.decisor)} está olhando as cartas…`;
    case 'vaza_concluida':
      return ultimoEventoDoTipo(p, 'vaza');
    case 'mao_concluida':
    case 'encerrada':
      return ultimoEventoDoTipo(p, 'resultado');
    default:
      return '';
  }
}

// ================================================================= MODAIS DA PARTIDA

function renderizarModais(p) {
  renderizarPedido(p);
  renderizarOnze(p);
  renderizarResultado(p);
}

/** UC-S05: responder pedido de aumento. */
function renderizarPedido(p) {
  const modal = $('#modal-pedido');
  const respostas = p.acoes.responder;
  clearTimeout(estado.timerPedido);
  if (respostas.length === 0) {
    modal.hidden = true;
    return;
  }
  if (modal.hidden) {
    // Dá tempo de ver o balão do desafiante antes de abrir a resposta.
    estado.timerPedido = setTimeout(() => (modal.hidden = false), 700);
  }
  const pedido = p.mao.pedido;
  const correrDa = p.mao.valor;
  $('#pedido-titulo').textContent = `${pedido.nome.toUpperCase()}!`;
  $('#pedido-texto').innerHTML =
    `<b>${escapar(nomeDe(p, pedido.autor))}</b> desafiou a nossa dupla a jogar valendo <b>${pedido.valorProposto}</b> pontos. ` +
    `Hoje a mão vale <b>${p.mao.valor}</b>.`;
  const proximo = { 3: 'Seis', 6: 'Nove', 9: 'Doze' }[pedido.valorProposto];
  const botoes = {
    aceitar: `<button class="botao-madeira" data-resposta="aceitar" type="button">Aceitar (${pedido.valorProposto})</button>`,
    aumentar: `<button class="botao-madeira botao-vermelho" data-resposta="aumentar" type="button">Pedir ${proximo}!</button>`,
    correr: `<button class="botao-madeira botao-escuro" data-resposta="correr" type="button">Correr (Eles +${correrDa})</button>`,
  };
  $('#pedido-botoes').innerHTML = ['aceitar', 'aumentar', 'correr'].filter((r) => respostas.includes(r)).map((r) => botoes[r]).join('');
}

$('#pedido-botoes').addEventListener('click', (evento) => {
  const botao = evento.target.closest('[data-resposta]');
  if (botao) enviar('respostas', { resposta: botao.dataset.resposta });
});

/** UC-S06: decidir mão de onze. */
function renderizarOnze(p) {
  const modal = $('#modal-onze');
  modal.hidden = !p.acoes.decidirOnze;
  if (modal.hidden) return;
  $('#onze-minhas').innerHTML = p.mao.minhasCartas.map(({ carta }) => htmlCarta(carta)).join('');
  $('#onze-parceiro').innerHTML = (p.mao.cartasDoParceiro ?? []).map((c) => htmlCarta(c)).join('');
  $('#onze-parceiro-nome').textContent = `Cartas de ${p.jogadores.norte.nome}`;
}

document.querySelectorAll('[data-onze]').forEach((botao) =>
  botao.addEventListener('click', () => enviar('mao-de-onze', { decisao: botao.dataset.onze })),
);

/** UC-S09: consultar resultado. */
function renderizarResultado(p) {
  const modal = $('#modal-resultado');
  if (!p.resultado) {
    modal.hidden = true;
    return;
  }
  const mostrar = () => {
    estado.resultadoMostradoDe = p.id;
    preencherResultado(estado.partida);
    modal.hidden = false;
    sons.tocar(p.resultado.vitoria ? 'vitoria' : 'derrota');
  };
  if (estado.resultadoMostradoDe === p.id) {
    preencherResultado(p);
    modal.hidden = false;
  } else if (!estado.timerResultado || estado.resultadoPendenteDe !== p.id) {
    // Deixa a última vaza à vista por um instante antes do resultado.
    estado.resultadoPendenteDe = p.id;
    clearTimeout(estado.timerResultado);
    estado.timerResultado = setTimeout(mostrar, p.resultado.desistencia ? 0 : 2200);
  }
}

function preencherResultado(p) {
  const r = p.resultado;
  const serie = p.serie;
  const caixa = document.querySelector('.resultado');
  caixa.classList.toggle('derrota', !r.vitoria);

  let faixa = r.vitoria ? 'Vitória' : 'Derrota';
  if (r.desistencia) faixa = 'Desistência';
  let titulo = r.vitoria ? 'Recompensa paga!' : 'Fim da linha, parceiro';
  if (serie) {
    if (serie.vencedora) titulo = serie.vencedora === 'nos' ? 'A série é nossa!' : 'Eles levaram a série';
    else titulo = r.vitoria ? `Queda ${serie.numeroDaQueda} é nossa!` : `Eles levaram a queda ${serie.numeroDaQueda}`;
  }
  if (r.desistencia) titulo = serie ? 'Série abandonada' : 'Você deixou a mesa';

  $('#resultado-faixa').textContent = faixa;
  $('#resultado-titulo').textContent = titulo;
  $('#resultado-subtitulo').textContent = r.desistencia
    ? 'Eles vencem por desistência.'
    : r.vitoria ? `${p.config.nome} e ${p.jogadores.norte.nome} limparam a mesa.` : 'Fica para a próxima rodada no saloon.';
  $('#resultado-nos').textContent = r.placar.nos;
  $('#resultado-eles').textContent = r.placar.eles;

  const dados = [
    ['Mãos concluídas', r.maosConcluidas],
    ['Maior aumento aceito', r.maiorAumento ? NOME_AUMENTO[r.maiorAumento] : 'nenhum'],
    ['Fama dos adversários', NOME_NIVEL[p.config.nivel]],
  ];
  if (serie) dados.push(['Quedas (Nós × Eles)', `${serie.quedas.nos} × ${serie.quedas.eles}`]);
  $('#resultado-dados').innerHTML = dados.map(([k, v]) => `<dt>${k}</dt><dd>${escapar(v)}</dd>`).join('');

  const botoes = [];
  if (serie && !serie.vencedora) {
    botoes.push('<button class="botao-madeira" data-fim="proxima-queda" type="button">Próxima queda</button>');
    botoes.push('<button class="botao-madeira botao-escuro" data-fim="abandonar-serie" type="button">Abandonar série</button>');
  } else if (!r.desistencia || (serie && !serie.desistencia)) {
    botoes.push(`<button class="botao-madeira" data-fim="jogar-novamente" type="button">${serie ? 'Revanche' : 'Jogar novamente'}</button>`);
    botoes.push('<button class="botao-madeira botao-escuro" data-fim="menu" type="button">Voltar ao menu</button>');
  } else {
    botoes.push('<button class="botao-madeira" data-fim="menu" type="button">Voltar ao menu</button>');
  }
  $('#resultado-botoes').innerHTML = botoes.join('');
}

$('#resultado-botoes').addEventListener('click', async (evento) => {
  const botao = evento.target.closest('[data-fim]');
  if (!botao || estado.ocupado) return;
  const p = estado.partida;
  const acao = botao.dataset.fim;
  if (acao === 'menu') return voltarAoMenu();
  if (acao === 'abandonar-serie') {
    const ok = await confirmar('Abandonar a série?', 'A série será encerrada por desistência com o placar de quedas atual.');
    if (ok) await substituirMesa(`/partidas/${p.id}/abandono-serie`, false);
    return;
  }
  await substituirMesa(`/partidas/${p.id}/${acao}`, true);
});

/** Chamadas que criam (ou atualizam) a mesa fora do fluxo da partida. */
async function substituirMesa(caminho, comChave) {
  estado.ocupado = true;
  document.querySelectorAll('#resultado-botoes button').forEach((b) => (b.disabled = true));
  try {
    const nova = await chamar('POST', caminho, comChave ? { chave: novaChave() } : {});
    estado.ocupado = false;
    if (nova.id !== estado.partida?.id) {
      $('#modal-resultado').hidden = true;
      sons.tocar('embaralhar');
    }
    aplicar(nova);
  } catch (erro) {
    estado.ocupado = false;
    avisar(erro.message);
    if (estado.partida) renderizarResultado(estado.partida);
  }
}

// ================================================================= BOTÕES DA MESA

$('#botao-regras').addEventListener('click', () => abrirRegras());

/** UC-S11: reiniciar partida. */
$('#botao-reiniciar').addEventListener('click', async () => {
  if (estado.ocupado) return avisar('Aguarde a jogada atual.');
  const p = estado.partida;
  if (!p || p.estado !== 'ativa') return avisar('Não há partida em andamento para reiniciar.');
  const ok = await confirmar(
    'Reiniciar a partida?',
    p.serie ? 'A queda atual recomeça em 0 × 0. O placar de quedas é mantido.' : 'O jogo em andamento será descartado e uma nova mesa começa em 0 × 0.',
  );
  if (!ok) return;
  try {
    estado.ocupado = true;
    const nova = await chamar('POST', `/partidas/${p.id}/reinicio`, { chave: novaChave() });
    estado.ocupado = false;
    aplicar(nova);
    sons.tocar('embaralhar');
  } catch (erro) {
    // E1: a mesa anterior continua acessível.
    estado.ocupado = false;
    avisar(`O reinício não foi concluído: ${erro.message}`);
    agendar();
  }
});

/** UC-S10: abandonar partida. */
$('#botao-abandonar').addEventListener('click', async () => {
  if (estado.ocupado) return avisar('Aguarde a jogada atual.');
  const p = estado.partida;
  if (!p) return;
  if (p.estado !== 'ativa') return voltarAoMenu();
  const ok = await confirmar(
    'Abandonar a mesa?',
    p.serie ? 'A queda em jogo vai para Eles e a série termina por desistência.' : 'Confirmar encerra a partida como derrota.',
  );
  if (!ok) return;
  try {
    estado.ocupado = true;
    const nova = await chamar('POST', `/partidas/${p.id}/abandono`, {});
    estado.ocupado = false;
    aplicar(nova);
  } catch (erro) {
    estado.ocupado = false;
    if (erro.partida) aplicar(erro.partida);
    avisar(erro.message);
    agendar();
  }
});

// ================================================================= MODAIS GENÉRICOS

function confirmar(titulo, texto) {
  pausar('confirmar');
  $('#confirmar-titulo').textContent = titulo;
  $('#confirmar-texto').textContent = texto;
  $('#modal-confirmar').hidden = false;
  $('#confirmar-nao').focus();
  return new Promise((resolver) => {
    estado.confirmar = (resposta) => {
      $('#modal-confirmar').hidden = true;
      estado.confirmar = null;
      retomar('confirmar');
      resolver(resposta);
    };
  });
}
$('#confirmar-sim').addEventListener('click', () => estado.confirmar?.(true));
$('#confirmar-nao').addEventListener('click', () => estado.confirmar?.(false));

/** UC-S08: consultar regras (suspende a mesa enquanto estiver aberto). */
function abrirRegras() {
  pausar('regras');
  $('#modal-regras').hidden = false;
  $('#fechar-regras').focus();
}
function fecharRegras() {
  $('#modal-regras').hidden = true;
  retomar('regras');
}
$('#fechar-regras').addEventListener('click', fecharRegras);
$('#modal-regras').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) fecharRegras();
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#modal-regras').hidden) fecharRegras();
  else if (estado.confirmar) estado.confirmar(false);
});

function fecharTodosOsModais() {
  clearTimeout(estado.timerPedido);
  document.querySelectorAll('.sobreposicao').forEach((m) => (m.hidden = true));
  estado.pausas.clear();
}

let timerAviso = null;
function avisar(mensagem) {
  const el = $('#aviso-flutuante');
  el.textContent = mensagem;
  el.hidden = false;
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => (el.hidden = true), 3500);
}

// ================================================================= SOM

const botaoSom = $('#botao-som');
function atualizarBotaoSom() {
  botaoSom.textContent = sons.ligado ? '🔊' : '🔇';
  botaoSom.setAttribute('aria-pressed', String(!sons.ligado));
  botaoSom.setAttribute('aria-label', sons.ligado ? 'Desligar som' : 'Ligar som');
  botaoSom.title = sons.ligado ? 'Desligar som' : 'Ligar som';
}
botaoSom.addEventListener('click', () => {
  sons.alternar();
  atualizarBotaoSom();
});
atualizarBotaoSom();

// O áudio só é liberado pelo navegador depois da primeira interação.
document.addEventListener('pointerdown', () => sons.desbloquear());
document.addEventListener('keydown', () => sons.desbloquear());

// Batida de madeira nos botões e nas opções de fama.
document.addEventListener('click', (evento) => {
  if (evento.target.closest('.botao-madeira, .botao-latao, .fama-opcao, .link-regras, .fechar')) sons.tocar('clique');
});

// ================================================================= INÍCIO

/** UC-S07: ao recarregar a página, volta para a mesa aberta da sessão. */
async function retomarSessao() {
  const id = sessionStorage.getItem(CHAVE_SESSAO);
  if (!id) return mostrarTela('inicial');
  try {
    let partida = await chamar('GET', `/partidas/${id}`);
    if (partida.estado === 'substituida' && partida.substituidaPor) {
      partida = await chamar('GET', `/partidas/${partida.substituidaPor}`);
    }
    entrarNaMesa(partida, { embaralhar: false });
  } catch {
    sessionStorage.removeItem(CHAVE_SESSAO);
    mostrarTela('inicial');
  }
}

retomarSessao();
