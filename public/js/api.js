/** Cliente da API REST do servidor. */

export class ErroDaApi extends Error {
  constructor(mensagem, status, partida) {
    super(mensagem);
    this.status = status;
    this.partida = partida;
  }
}

export async function chamar(metodo, caminho, corpo) {
  let resposta;
  try {
    resposta = await fetch(`/api${caminho}`, {
      method: metodo,
      headers: corpo ? { 'Content-Type': 'application/json' } : undefined,
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new ErroDaApi('Sem conexão com o saloon. Verifique se o servidor está rodando.', 0, undefined);
  }
  let dados;
  try {
    dados = await resposta.json();
  } catch {
    throw new ErroDaApi('O jogo precisa do servidor do projeto. No Windows, abra Jogar-Truco.cmd.', resposta.status, undefined);
  }
  if (!resposta.ok) {
    throw new ErroDaApi(dados.erro || 'Algo deu errado.', resposta.status, dados.partida);
  }
  return dados;
}

export function novaChave() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}
