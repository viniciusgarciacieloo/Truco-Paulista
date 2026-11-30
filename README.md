# Truco Paulista — Velho Oeste 🤠

Jogo de Truco Paulista para navegador, construído a partir dos casos de uso em
[`documentos/casos-de-uso.md`](documentos/casos-de-uso.md). Você joga em dupla com um
bot parceiro contra dois bots adversários, numa mesa de couro no meio do deserto.

- **Front-end:** HTML, CSS e JavaScript puro (`public/`)
- **Back-end:** TypeScript + Node.js + Express (`src/`)
- **Testes:** Vitest + Supertest (`tests/`)

## Criadores

- RA 143379 — Luís Gustavo Ribeiro de Freitas
- RA 143653 — Vinícius Garcia Del Cielo

## Como rodar

Pré-requisito: [Node.js](https://nodejs.org) 20 ou mais recente.

No Windows, abra **[`Jogar-Truco.cmd`](Jogar-Truco.cmd)** na pasta do projeto.
O atalho inicia o servidor e abre o jogo no navegador. Deixe a janela do servidor
aberta enquanto joga. O HTML em `public/index.html` precisa desse servidor para
criar a mesa e executar as jogadas.

Para iniciar pelo terminal:

```powershell
npm install
npm run dev
```

Abra <http://localhost:3000>. A opção **Efeitos reduzidos**, ao lado das cartas,
diminui as animações e mantém as pausas das jogadas. A preferência fica salva
no navegador. Para demonstrações com pausas menores, use <http://localhost:3000/?rapido>.

Outros comandos:

| Comando | O que faz |
|---|---|
| `npm test` | Roda os testes automatizados |
| `npm run typecheck` | Verifica os tipos do TypeScript |
| `npm run build` e `npm start` | Compila para `dist/` e roda a versão compilada |

## Arquitetura

O servidor é **autoritativo**: toda regra é validada no back-end, e o navegador só
recebe o que o jogador pode ver. As cartas dos bots nunca saem do servidor (UC-I02).

```
src/
  dominio/        Regras puras, sem dependência de HTTP
    carta.ts        Cartas, ordem de força e manilhas
    baralho.ts      Baralho de 40 cartas e embaralhamento
    mesa.ts         Posições, duplas, ordem da vez e rotação do pé
    apuracao.ts     Apuração da vaza e tabela de resultado da mão
    aposta.ts       Sequência 1 → 3 → 6 → 9 → 12
    partida.ts      Máquina de estados da partida
    bot.ts          Contrato entre a mesa e os bots
    erros.ts        Exceções dos casos de uso
  bots/           Novato, Pistoleiro e Xerife
  aplicacao/
    servicoPartidas.ts  Um método por caso de uso de sistema
    visao.ts            O que o jogador pode ver (UC-S07)
  api/rotas.ts    Rotas REST
public/           Tela inicial, mesa, modais, CSS e JS
tests/            Testes de regras, serviço, API e simulações
```

### Fases da partida

```
decisao_onze ──► vez ◄──► pedido
                  │
                  ▼
           vaza_concluida ──► vez
                  │
                  ▼
           mao_concluida ──► (nova mão)
                  │
                  ▼
              encerrada
```

Quando é a vez de um bot, ou depois de uma vaza ou mão, o navegador chama
`POST /avancar` no ritmo das animações, e o servidor aplica **um** passo.
Cada ação leva a `versao` da mesa: uma ação repetida ou atrasada é recusada como
obsoleta (UC-S01 E2, UC-S11 E2, UC-S12 E2).

## Casos de uso → código

| Caso de uso | Onde está |
|---|---|
| UC-S01 / UC-R01 Iniciar partida | `ServicoPartidas.iniciar`, `POST /api/partidas`, formulário "Procura-se" |
| UC-S02 Disputar partida | `Partida` (`avancar`, `apurarVazaAtual`, `encerrarMao`) |
| UC-S03 Jogar carta | `Partida.jogarCarta`, `POST /jogadas` |
| UC-S04 Pedir aumento | `Partida.pedirAumento`, `POST /aumentos` |
| UC-S05 Responder pedido | `Partida.responderPedido`, `POST /respostas` |
| UC-S06 Mão de onze | `Partida.decidirMaoDeOnze`, `POST /mao-de-onze` |
| UC-S07 Acompanhar mesa | `montarVisao`, `GET /api/partidas/:id` |
| UC-S08 Consultar regras | Modal "Regras da casa" (pausa a mesa) |
| UC-S09 Consultar resultado | Modal de resultado |
| UC-S10 Abandonar | `Partida.abandonar`, `POST /abandono` |
| UC-S11 Reiniciar | `ServicoPartidas.reiniciar`, `POST /reinicio` |
| UC-S12 Jogar novamente | `ServicoPartidas.jogarNovamente`, `POST /jogar-novamente` |
| UC-S13 Série em quedas | `ServicoPartidas.proximaQueda` / `abandonarSerie` |
| UC-I01 Preparar mesa | `ServicoPartidas.criarRegistro` |
| UC-I02 Preparar mão | `Partida.iniciarMao`, `distribuirComValidacao` |
| UC-X01 Carta coberta | `Partida.podeCobrir`, `apurarVaza` |
| UC-X02 Mão de ferro | `Partida` (tipo `ferro`) e `montarVisao` (cartas ocultas) |

## Sons

Os efeitos são sintetizados no navegador com a Web Audio API ([`public/js/sons.js`](public/js/sons.js)),
sem nenhum arquivo de áudio. O servidor marca cada evento do histórico com um código
(`marca`, por exemplo `pedido`, `vaza_nos` ou `vitoria`), e o front-end escolhe o som
por esse código. O botão 🔊 no canto superior direito liga e desliga o som, e a
preferência fica salva no navegador.

| Momento | Som |
|---|---|
| Nova mão | Cartas sendo embaralhadas |
| Carta jogada / coberta | Carta batendo no couro / batida abafada |
| Truco, Seis, Nove, Doze | Tiro de revólver com ricochete |
| Aceitar | Badalada de sino |
| Correr | Assobio descendo e cascos fugindo |
| Vaza de Nós / de Eles / canga | Moedas / batida grave / duas batidas |
| Pontos para Nós / para Eles | Chuva de moedas / dois toques graves |
| Mão de onze e mão de ferro | Tambores de tensão |
| Sua vez | Espora tilintando |
| Vitória / derrota | Fanfarra de metais / gaita triste |

## Decisões de interpretação

- **Rotação do pé (UC-S02, passo 6).** "A próxima mão começa pelo jogador à esquerda de
  quem abriu a primeira vaza... O pé gira na mesma direção." Como a vez anda para a
  direita (Sul → Leste → Norte → Oeste), "esquerda" foi lida como a posição anterior.
  Assim, o novo pé é quem estava à esquerda do pé anterior, e quem abre continua sendo
  quem está à direita do pé. Essa regra fica isolada em `proximoPe` (`src/dominio/mesa.ts`).
- **Bots.** O Novato joga cartas ao acaso. O Pistoleiro joga a carta mais barata que
  resolve a vaza e só pede com mão boa. O Xerife também conta as cartas que já saíram,
  sabe quando tem a maior carta restante, descarta coberto e blefa às vezes. Um teste de
  simulação confirma que o Xerife vence o Novato na maioria das partidas.
- **Mesas em memória.** As partidas ficam na memória do servidor e são descartadas após
  6 horas sem uso. Recarregar a página volta para a mesa aberta (UC-S07).
