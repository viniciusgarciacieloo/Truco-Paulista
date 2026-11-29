/** Desenho das cartas e dos personagens (HTML/SVG gerados por código). */

const NOME_VALOR = {
  A: 'Ás', K: 'Rei', J: 'Valete', Q: 'Dama',
  2: 'Dois', 3: 'Três', 4: 'Quatro', 5: 'Cinco', 6: 'Seis', 7: 'Sete',
};
const NOME_NAIPE = { ouros: 'Ouros', espadas: 'Espadas', copas: 'Copas', paus: 'Paus' };

export function escapar(texto) {
  return String(texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function descreverCarta(carta) {
  if (!carta) return 'Carta virada para baixo';
  return `${NOME_VALOR[carta.valor]} de ${NOME_NAIPE[carta.naipe]}${carta.manilha ? ' (manilha)' : ''}`;
}

/** Carta aberta, ou o verso quando `carta` é null. */
export function htmlCarta(carta, classes = '') {
  if (!carta) return `<div class="carta verso ${classes}" role="img" aria-label="Carta virada para baixo"></div>`;
  const vermelha = carta.naipe === 'copas' || carta.naipe === 'ouros';
  const figura = carta.valor === 'K' || carta.valor === 'J' || carta.valor === 'Q';
  const canto = `${carta.valor}<small>${carta.simbolo}</small>`;
  return `
    <div class="carta ${vermelha ? 'vermelha' : ''} ${carta.manilha ? 'manilha' : ''} ${classes}" role="img" aria-label="${escapar(descreverCarta(carta))}">
      <span class="canto canto-sup">${canto}</span>
      <span class="meio">${figura ? `<span class="meio-letra">${carta.valor}</span>` : carta.simbolo}</span>
      <span class="canto canto-inf">${canto}</span>
    </div>`;
}

export function htmlVersosMini(quantidade) {
  return `<div class="versos-mini" aria-label="${quantidade} cartas na mão">${'<span></span>'.repeat(quantidade)}</div>`;
}

/** Aparência de cada personagem. */
const VISUAL = {
  sul: { pele: '#e2a874', chapeu: '#8a5a2b', faixa: '#3b2306', lenco: '#2f9c97', camisa: '#6b4a2e', bigode: false, barba: false, cabelo: null },
  norte: { pele: '#c68650', chapeu: '#2a1d16', faixa: '#b8893a', lenco: '#2f9c97', camisa: '#3f5160', bigode: true, barba: false, cabelo: null },
  leste: { pele: '#f0c39a', chapeu: '#6d1f2a', faixa: '#e0a93c', lenco: '#b8432f', camisa: '#4b2f4f', bigode: false, barba: false, cabelo: '#b4532a' },
  oeste: { pele: '#d39662', chapeu: '#b59a72', faixa: '#5b3c22', lenco: '#b8432f', camisa: '#5d5a3a', bigode: false, barba: true, cabelo: null },
};

export function svgAvatar(posicao) {
  const v = VISUAL[posicao];
  const cabeloAtras = v.cabelo
    ? `<path d="M27 50 Q24 82 34 92 L66 92 Q76 82 73 50 Z" fill="${v.cabelo}"/>`
    : '';
  const bigode = v.bigode
    ? `<path d="M38 66 Q44 61 50 64 Q56 61 62 66 Q58 70 50 67 Q42 70 38 66 Z" fill="#3a2414"/>`
    : '';
  const barba = v.barba
    ? `<path d="M33 60 Q34 78 50 80 Q66 78 67 60 Q62 72 50 72 Q38 72 33 60 Z" fill="#6b5039" opacity="0.55"/>`
    : '';
  const boca = v.bigode ? '' : `<path d="M44 68 Q50 72 56 68" stroke="#6b2f1f" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  const labios = v.cabelo ? `<path d="M45 68 Q50 71 55 68" stroke="#a8323a" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : boca;
  return `
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" fill="#e8b56e"/>
      <circle cx="50" cy="40" r="44" fill="#f2c98a" opacity="0.6"/>
      ${cabeloAtras}
      <path d="M18 100 Q22 80 50 80 Q78 80 82 100 Z" fill="${v.camisa}"/>
      <path d="M36 80 L50 96 L64 80 Z" fill="${v.lenco}"/>
      <rect x="43" y="70" width="14" height="12" fill="${v.pele}"/>
      <ellipse cx="50" cy="58" rx="18" ry="20" fill="${v.pele}"/>
      ${barba}
      <circle cx="43" cy="56" r="2.3" fill="#2a190d"/>
      <circle cx="57" cy="56" r="2.3" fill="#2a190d"/>
      <path d="M39 50 L46 51 M54 51 L61 50" stroke="#2a190d" stroke-width="1.8" stroke-linecap="round"/>
      ${bigode}
      ${labios}
      <ellipse cx="50" cy="42" rx="40" ry="8" fill="${v.chapeu}"/>
      <path d="M30 42 Q31 18 42 16 Q50 22 58 16 Q69 18 70 42 Z" fill="${v.chapeu}"/>
      <path d="M31 36 Q50 40 69 36 L69.5 41 Q50 45 30.5 41 Z" fill="${v.faixa}"/>
      <ellipse cx="50" cy="42" rx="40" ry="8" fill="none" stroke="rgba(0,0,0,0.25)" stroke-width="1.5"/>
    </svg>`;
}
