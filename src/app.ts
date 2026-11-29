import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ServicoPartidas } from './aplicacao/servicoPartidas.js';
import { criarRotas } from './api/rotas.js';

const PASTA_PUBLICA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

export function criarApp(servico = new ServicoPartidas()): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));
  app.use('/api', criarRotas(servico));
  app.use('/api', (_req, res) => {
    res.status(404).json({ erro: 'Rota não encontrada.' });
  });
  app.use(express.static(PASTA_PUBLICA));
  // JSON malformado é recusado antes de chegar às rotas.
  app.use((erro: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (erro instanceof SyntaxError) {
      res.status(400).json({ erro: 'Requisição malformada.' });
      return;
    }
    next(erro);
  });
  return app;
}
