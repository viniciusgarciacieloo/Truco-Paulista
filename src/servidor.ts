import { execFile } from 'node:child_process';
import { ServicoPartidas } from './aplicacao/servicoPartidas.js';
import { criarApp } from './app.js';

const porta = Number(process.env.PORT ?? 3000);
const servico = new ServicoPartidas();
const app = criarApp(servico);

// Mesas abandonadas por mais de 6 horas são descartadas.
setInterval(() => servico.limparExpiradas(), 30 * 60 * 1000).unref();

app.listen(porta, () => {
  const url = `http://localhost:${porta}`;
  console.log(`🤠 Truco Paulista no ar: ${url}`);
  if (process.platform === 'win32' && process.argv.includes('--abrir-navegador')) {
    execFile(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'start', '', url], { windowsHide: true }, (erro) => {
      if (erro) console.error(`Abra o jogo no navegador: ${url}`);
    });
  }
});
