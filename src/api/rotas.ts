/**
 * API REST. Cada rota corresponde a um caso de uso de sistema.
 */
import { type NextFunction, type Request, type Response, Router } from 'express';
import { AcaoInvalida, AcaoObsoleta, ConfiguracaoInvalida, FalhaNaPreparacao } from '../dominio/erros.js';
import { PartidaNaoEncontrada, type Registro, type ServicoPartidas } from '../aplicacao/servicoPartidas.js';
import { montarVisao } from '../aplicacao/visao.js';

type Manipulador = (req: Request) => Registro;

function texto(valor: unknown): string | undefined {
  return typeof valor === 'string' && valor.length > 0 && valor.length <= 100 ? valor : undefined;
}

export function criarRotas(servico: ServicoPartidas): Router {
  const rotas = Router();

  const responder = (manipulador: Manipulador, status = 200) => (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(status).json(montarVisao(manipulador(req)));
    } catch (erro) {
      // Guarda o id para que o tratador de erros devolva a mesa vigente.
      res.locals.idPartida = req.params.id;
      next(erro);
    }
  };

  const id = (req: Request) => String(req.params.id);
  const versao = (req: Request): unknown => req.body?.versao;

  // UC-S01 / UC-R01: sentar à mesa.
  rotas.post(
    '/partidas',
    responder((req) => servico.iniciar(req.body ?? {}, texto(req.body?.chave)), 201),
  );

  // UC-S07: acompanhar mesa e placar.
  rotas.get('/partidas/:id', responder((req) => servico.obter(id(req))));

  // UC-S03 / UC-X01 / UC-X02: jogar carta (aberta, coberta ou às cegas).
  rotas.post(
    '/partidas/:id/jogadas',
    responder((req) =>
      servico.executar(id(req), versao(req), {
        tipo: 'jogar',
        indice: Number(req.body?.indice),
        coberta: req.body?.coberta === true,
      }),
    ),
  );

  // UC-S04: pedir aumento.
  rotas.post('/partidas/:id/aumentos', responder((req) => servico.executar(id(req), versao(req), { tipo: 'pedir' })));

  // UC-S05: responder pedido de aumento.
  rotas.post(
    '/partidas/:id/respostas',
    responder((req) => servico.executar(id(req), versao(req), { tipo: 'responder', resposta: req.body?.resposta })),
  );

  // UC-S06: decidir mão de onze.
  rotas.post(
    '/partidas/:id/mao-de-onze',
    responder((req) => servico.executar(id(req), versao(req), { tipo: 'onze', decisao: req.body?.decisao })),
  );

  // UC-S02, passo 3: a mesa anda um passo (vez de um bot ou fim de vaza/mão).
  rotas.post('/partidas/:id/avancar', responder((req) => servico.executar(id(req), versao(req), { tipo: 'avancar' })));

  // UC-S10: abandonar partida.
  rotas.post('/partidas/:id/abandono', responder((req) => servico.abandonar(id(req), versao(req))));

  // UC-S13, A2: abandonar a série entre quedas.
  rotas.post('/partidas/:id/abandono-serie', responder((req) => servico.abandonarSerie(id(req))));

  // UC-S11: reiniciar partida.
  rotas.post('/partidas/:id/reinicio', responder((req) => servico.reiniciar(id(req), texto(req.body?.chave)), 201));

  // UC-S12: jogar novamente.
  rotas.post(
    '/partidas/:id/jogar-novamente',
    responder((req) => servico.jogarNovamente(id(req), texto(req.body?.chave)), 201),
  );

  // UC-S13, passo 5: próxima queda da série.
  rotas.post(
    '/partidas/:id/proxima-queda',
    responder((req) => servico.proximaQueda(id(req), texto(req.body?.chave)), 201),
  );

  // Tradução das exceções dos casos de uso para respostas HTTP.
  rotas.use((erro: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const comMesa = () => {
      const idPartida = res.locals.idPartida;
      if (typeof idPartida !== 'string') return undefined;
      try {
        return montarVisao(servico.obter(idPartida));
      } catch {
        return undefined;
      }
    };
    if (erro instanceof ConfiguracaoInvalida) {
      res.status(400).json({ erro: erro.message });
    } else if (erro instanceof PartidaNaoEncontrada) {
      res.status(404).json({ erro: erro.message });
    } else if (erro instanceof AcaoObsoleta) {
      res.status(409).json({ erro: erro.message, partida: comMesa() });
    } else if (erro instanceof AcaoInvalida) {
      res.status(422).json({ erro: erro.message, partida: comMesa() });
    } else if (erro instanceof FalhaNaPreparacao) {
      res.status(503).json({ erro: erro.message, partida: comMesa() });
    } else if (erro instanceof SyntaxError) {
      res.status(400).json({ erro: 'Requisição malformada.' });
    } else {
      console.error(erro);
      res.status(500).json({ erro: 'Algo deu errado no saloon. Tente novamente.' });
    }
  });

  return rotas;
}
