import { ServicoPartidas } from './aplicacao/servicoPartidas.js';
import { criarApp } from './app.js';

const porta = Number(process.env.PORT ?? 3000);
const servico = new ServicoPartidas();
const app = criarApp(servico);

// Mesas abandonadas por mais de 6 horas são descartadas.
setInterval(() => servico.limparExpiradas(), 30 * 60 * 1000).unref();

app.listen(porta, () => {
  console.log(`🤠 Truco Paulista no ar: http://localhost:${porta}`);
});
