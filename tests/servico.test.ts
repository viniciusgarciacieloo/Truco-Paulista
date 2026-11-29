import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { aleatorioComSemente } from '../src/dominio/baralho.js';
import { AcaoInvalida, AcaoObsoleta, ConfiguracaoInvalida } from '../src/dominio/erros.js';
import { ServicoPartidas, normalizarNome } from '../src/aplicacao/servicoPartidas.js';
import { montarVisao } from '../src/aplicacao/visao.js';
import { criarApp } from '../src/app.js';

function servico() {
  return new ServicoPartidas({ aleatorio: aleatorioComSemente(99) });
}

describe('UC-S01 — iniciar partida', () => {
  it('A1: nome vazio vira Forasteiro e o nível padrão é Pistoleiro', () => {
    const r = servico().iniciar({ nome: '   ' });
    expect(r.config).toEqual({ nome: 'Forasteiro', nivel: 'pistoleiro', serie: false });
    expect(r.partida.placar).toEqual({ nos: 0, eles: 0 });
  });

  it('normaliza espaços do nome', () => {
    expect(normalizarNome('  Billy   the   Kid ')).toBe('Billy the Kid');
  });

  it('E1: nível inválido é recusado', () => {
    expect(() => servico().iniciar({ nome: 'Ana', nivel: 'deus' })).toThrow(ConfiguracaoInvalida);
  });

  it('E2: confirmação repetida mantém a partida já criada', () => {
    const s = servico();
    const a = s.iniciar({ nome: 'Ana' }, 'chave-1');
    const b = s.iniciar({ nome: 'Ana' }, 'chave-1');
    expect(b.id).toBe(a.id);
  });
});

describe('UC-I01 — preparar mesa', () => {
  it('parceiro Pistoleiro em Norte e adversários no nível escolhido', () => {
    const visao = montarVisao(servico().iniciar({ nome: 'Ana', nivel: 'xerife' }));
    expect(visao.jogadores.sul).toMatchObject({ nome: 'Ana', dupla: 'nos', nivel: null });
    expect(visao.jogadores.norte).toMatchObject({ dupla: 'nos', nivel: 'pistoleiro' });
    expect(visao.jogadores.leste).toMatchObject({ dupla: 'eles', nivel: 'xerife' });
    expect(visao.jogadores.oeste).toMatchObject({ dupla: 'eles', nivel: 'xerife' });
  });
});

describe('UC-S07 — a visão nunca revela cartas escondidas', () => {
  it('cartas dos bots não aparecem na visão do jogador', () => {
    const visao = montarVisao(servico().iniciar({}));
    const texto = JSON.stringify(visao);
    expect(visao.mao.minhasCartas).toHaveLength(3);
    expect(visao.mao.cartasDoParceiro).toBeNull();
    expect(texto).not.toContain('"cartas":[');
  });
});

describe('UC-S02 — ações com versão', () => {
  it('ação com versão antiga é rejeitada como obsoleta', () => {
    const s = servico();
    const r = s.iniciar({});
    const versaoAntiga = r.partida.versao - 1;
    expect(() => s.executar(r.id, versaoAntiga, { tipo: 'avancar' })).toThrow(AcaoObsoleta);
  });
});

describe('UC-S11 / UC-S12 — reiniciar e jogar novamente', () => {
  it('reiniciar cria mesa nova em 0 × 0 e invalida a anterior', () => {
    const s = servico();
    const a = s.iniciar({ nome: 'Ana', nivel: 'novato' });
    const b = s.reiniciar(a.id, 'r1');
    expect(b.id).not.toBe(a.id);
    expect(b.config).toEqual(a.config);
    expect(a.estado).toBe('substituida');
    expect(() => s.executar(a.id, undefined, { tipo: 'avancar' })).toThrow(AcaoObsoleta);
    // E2: confirmação duplicada devolve a mesa vigente.
    expect(s.reiniciar(a.id, 'r2').id).toBe(b.id);
  });

  it('jogar novamente só depois do fim e com a mesma configuração', () => {
    const s = servico();
    const a = s.iniciar({ nome: 'Ana', nivel: 'xerife' });
    expect(() => s.jogarNovamente(a.id)).toThrow(AcaoInvalida);
    while (a.estado === 'ativa') jogarSozinho(s, a.id);
    const b = s.jogarNovamente(a.id, 'j1');
    expect(b.config).toEqual(a.config);
    expect(b.partida.placar).toEqual({ nos: 0, eles: 0 });
  });
});

describe('UC-S10 / UC-S13 — série em quedas', () => {
  it('abandono durante a série dá a queda a Eles e encerra a série por desistência', () => {
    const s = servico();
    const a = s.iniciar({ serie: true });
    s.abandonar(a.id);
    expect(a.serie).toMatchObject({ quedas: { nos: 0, eles: 1 }, vencedora: 'eles', desistencia: true });
  });

  it('a série termina quando uma dupla soma duas quedas', () => {
    const s = servico();
    let atual = s.iniciar({ serie: true });
    const serie = atual.serie!;
    while (!serie.vencedora) {
      while (atual.estado === 'ativa') jogarSozinho(s, atual.id);
      if (!serie.vencedora) atual = s.proximaQueda(atual.id);
    }
    expect(Math.max(serie.quedas.nos, serie.quedas.eles)).toBe(2);
    expect(serie.numeroDaQueda).toBe(serie.quedas.nos + serie.quedas.eles);
  });

  it('reiniciar uma queda preserva o placar de quedas', () => {
    const s = servico();
    const a = s.iniciar({ serie: true });
    while (a.estado === 'ativa') jogarSozinho(s, a.id);
    const b = s.proximaQueda(a.id);
    const c = s.reiniciar(b.id);
    expect(c.serie).toBe(a.serie);
    expect(c.serie!.numeroDaQueda).toBe(2);
  });
});

describe('API REST', () => {
  it('fluxo básico: criar, consultar, recusar ação inválida', async () => {
    const app = criarApp(servico());
    const criada = await request(app).post('/api/partidas').send({ nome: 'Ana', nivel: 'novato', chave: 'k' });
    expect(criada.status).toBe(201);
    expect(criada.body.placar).toEqual({ nos: 0, eles: 0 });

    const consulta = await request(app).get(`/api/partidas/${criada.body.id}`);
    expect(consulta.status).toBe(200);

    const invalida = await request(app)
      .post(`/api/partidas/${criada.body.id}/mao-de-onze`)
      .send({ versao: consulta.body.versao, decisao: 'jogar' });
    expect(invalida.status).toBe(422);
    expect(invalida.body.erro).toBeTruthy();
    expect(invalida.body.partida.versao).toBe(consulta.body.versao);

    const nivelRuim = await request(app).post('/api/partidas').send({ nivel: 'xyz' });
    expect(nivelRuim.status).toBe(400);

    const inexistente = await request(app).get('/api/partidas/nao-existe');
    expect(inexistente.status).toBe(404);
  });
});

/** Joga pelo humano escolhendo sempre a primeira opção legal. */
function jogarSozinho(s: ServicoPartidas, id: string) {
  const r = s.obter(id);
  const v = montarVisao(r);
  if (v.acoes.avancar) s.executar(id, v.versao, { tipo: 'avancar' });
  else if (v.acoes.decidirOnze) s.executar(id, v.versao, { tipo: 'onze', decisao: 'jogar' });
  else if (v.acoes.responder.length) s.executar(id, v.versao, { tipo: 'responder', resposta: 'aceitar' });
  else if (v.acoes.jogar) s.executar(id, v.versao, { tipo: 'jogar', indice: 0 });
}
