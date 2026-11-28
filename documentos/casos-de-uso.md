# Casos de uso do Truco Paulista

## Caso de uso de negócio

### UC-B01 — Disputar uma partida de Truco Paulista

**Referência.** Variante de baralho cheio, manilhas variáveis e mão de ferro fechada. O corte seco da mesa física segue o regulamento do VI JUFFS. [Regulamento da AABB-SP, art. 10](https://aabbsp.com.br/storage/0%202022/07.%20JULHO/Regulamento%20Truco.pdf) · [Regulamento do VI JUFFS, art. 3º](https://site-antigo-2025.uffs.edu.br/pastas-ocultas/bd/pro-reitoria-de-assuntos-estudantis/arquivos/regulamento-truco-paulista/@@download/file)

**Objetivo.** Disputar mãos em dupla até determinar a vencedora da partida.

**Ator principal.** Um jogador da mesa.

**Atores secundários.** Parceiro e dois adversários.

**Gatilho.** Quatro participantes combinam iniciar a partida.

**Pré-condições.** As duplas estão formadas e há um baralho adequado à modalidade.

**Pós-condições.** A partida tem uma dupla vencedora pelo placar ou foi encerrada por desistência.

**Pós-condição de falha.** Uma distribuição inválida não libera a mão para ser jogada e o placar é preservado.

**Fluxo principal**

1. Os participantes se organizam frente a seus parceiros e sorteiam o primeiro pé.
2. O pé embaralha o baralho. O adversário anterior na ordem faz um corte seco. O pé distribui três cartas a cada participante e revela a vira.
3. Os participantes identificam as manilhas. Quem está na posição seguinte ao pé começa a primeira rodada.
4. Cada participante joga uma carta na sua vez. A mesa compara as cartas, registra a dupla vencedora da rodada ou o empate e disputa as rodadas necessárias.
5. A dupla vencedora da mão soma os pontos correspondentes. Se ninguém chegou a 12, o jogador à esquerda de quem abriu a primeira vaza passa a abrir a mão seguinte. Os participantes giram o pé e voltam ao passo 2.
6. Os participantes reconhecem a dupla vencedora e encerram a partida.

**Fluxos alternativos**

- **A1 — Aumento (passo 4).** Na sua vez e antes de baixar a carta, um jogador pode pedir Truco, Seis, Nove ou Doze. A dupla adversária aceita, corre ou aumenta conforme UC-S04 e UC-S05. Se correr, a dupla que pediu recebe os pontos já confirmados e segue-se ao passo 5. Depois do aceite final, prossegue a vez suspensa no passo 4.
- **A2 — Mãos especiais (entre 3 e 4).** Em 11 × 11, a mão é jogada às cegas e as quatro cartas são viradas juntas ao fim de cada vaza. Com apenas uma dupla em 11, ela examina as cartas do parceiro, decide jogar por três pontos ou concede um ponto e segue ao passo 5.
- **A3 — Empates (passo 4).** A mão segue a apuração descrita em UC-S02. Em empate total, no passo 5 a pontuação permanece e o pé gira.
- **A4 — Desistência (após o passo 1).** Uma dupla abandona a partida e a adversária vence por desistência.

**Exceções**

- **E1 — Erro na distribuição (passo 2).** Se alguma posição recebeu quantidade incorreta, os participantes recolhem as cartas e refazem o passo 2 com o mesmo pé e placar.

## Casos de uso de sistema

### UC-S01 — Iniciar partida

**Objetivo.** Começar uma partida com o nome e o nível de adversários escolhidos.

**Ator principal.** Jogador.

**Gatilho.** O jogador confirma sua entrada na tela inicial.

**Pré-condições.** Tela inicial disponível, com possibilidade de iniciar uma partida.

**Pós-condições.** Mesa preparada em 0 × 0 e primeira mão em preparação.

**Pós-condição de falha.** A configuração pode ser corrigida ou reenviada. Se uma confirmação anterior já criou a mesa, ela segue válida.

**Fluxo principal**

1. O sistema apresenta as opções de nome e dificuldade dos adversários, com Pistoleiro selecionado.
2. O jogador informa um nome, seleciona o nível e confirma.
3. O sistema normaliza o nome, valida a configuração e executa UC-I01.
4. O sistema exibe a mesa e inicia UC-S02.

**Fluxos alternativos**

- **A1 — Padrões (passos 2 e 3).** Se o nome está vazio ou contém apenas espaços, o sistema usa Forasteiro. Se o jogador mantém o nível inicial, usa Pistoleiro.
- **A2 — Série opcional (passo 2).** Se o modo de série estiver disponível e for escolhido, a confirmação segue UC-S13.

**Exceções**

- **E1 — Nível inválido (passo 3).** O sistema preserva os dados da tela, informa que é necessário escolher um nível disponível e retorna ao passo 2.
- **E2 — Confirmação repetida (passo 3).** O sistema mantém a partida já criada e ignora a solicitação duplicada.
- **E3 — Falha ao preparar (passo 3).** O sistema informa que a partida não foi iniciada e permite nova confirmação com os dados preenchidos.

### UC-S02 — Disputar partida

**Objetivo.** Disputar mãos com a dupla até o resultado da partida.

**Ator principal.** Jogador.

**Gatilho.** O sistema disponibiliza a mesa após a criação da partida.

**Pré-condições.** Quatro posições ocupadas, duplas definidas e primeiro pé sorteado.

**Pós-condições.** Uma dupla venceu e o resultado está disponível em UC-S09, ou a sessão dessa partida foi encerrada por UC-S10 ou substituída por UC-S11.

**Pós-condição de falha.** Uma ação rejeitada preserva a fase da disputa e os eventos já confirmados.

**Fluxo principal**

1. O sistema classifica a mão pelo placar e executa UC-I02 com o pé da mão atual.
2. O sistema informa a vira, as manilhas e quem joga primeiro. Em uma mão comum, o valor inicial é 1 ponto.
3. Na vez do jogador, o sistema indica as ações disponíveis e recebe a jogada (UC-S03). Na vez de um bot, o sistema aplica uma ação legal do perfil correspondente (UC-I01) usando suas cartas visíveis e as informações públicas. Se uma decisão automática for inválida, o sistema escolhe outra ação legal da mesma fase. Após cada carta, a vez avança para a direita até completar a vaza, na ordem Sul → Leste → Norte → Oeste → Sul.
4. Ao reunir quatro cartas, o sistema compara as cartas abertas pela ordem de força de UC-I02 e publica o resultado conforme a apuração abaixo. Se a mão continua, indica quem abre a próxima vaza, libera as posições da mesa e volta ao passo 3.
5. O sistema soma os pontos uma única vez à dupla vencedora e atualiza o histórico e o placar. Em empate total, o placar permanece igual. Pedidos e aumentos valem apenas para a mão em que ocorreram.
6. Se nenhuma dupla alcançou 12 pontos, a próxima mão começa pelo jogador à esquerda de quem abriu a **primeira vaza da mão anterior**. O pé gira na mesma direção e o fluxo volta ao passo 1. Caso contrário, encerra a partida e exibe o placar obtido, mesmo que passe de 12 pontos (UC-S09).

**Apuração do passo 4**

O sistema ignora cartas cobertas. Se as cartas de maior força forem da mesma dupla, ela vence a vaza. Se houver vaza seguinte, abre quem jogou primeiro entre os autores dessas cartas. Se as maiores forem das duas duplas, dá canga. As quatro cartas cobertas também geram empate.

| Primeira vaza | Segunda vaza | Terceira vaza | Resultado da mão |
|---|---|---|---|
| A | A ou empate | — | A vence na segunda vaza. |
| Empate | A | — | A vence na segunda vaza. |
| A | B | A | A vence. |
| A | B | B | B vence. |
| A | B | Empate | A vence. |
| Empate | Empate | A | A vence. |
| Empate | Empate | Empate | Ninguém pontua. |

A e B representam as duas duplas em qualquer ordem.

**Fluxos alternativos**

- **A1 — Mão de onze (passo 1).** Se apenas uma dupla tem 11 pontos, a decisão acontece depois da distribuição. Para Nós, executa-se UC-S06. Para Eles, o primeiro bot da dupla na ordem de jogo decide usando as cartas de ambos os parceiros. Se a dupla joga, segue ao passo 2 valendo 3 e sem aumentos. Se corre, segue ao passo 5 com 1 ponto para a outra dupla.
- **A2 — Mão de ferro (após o passo 1).** Em 11 × 11, após o preparo de UC-I02, a mão segue por UC-X02. O resultado volta ao passo 5.
- **A3 — Pedido de aumento (passo 3).** Na mão comum, o jogador pode pedir em UC-S04 e os bots podem pedir na própria vez com as mesmas regras. O humano responde pela dupla Nós em UC-S05. Se alguém corre, vai ao passo 5 com os pontos confirmados da negociação. Após o aceite final, retoma o passo 3 na vez suspensa.
- **A4 — Vaza empatada (passo 4).** Se a mão continuar, a próxima vaza é aberta por quem jogou primeiro uma das cartas empatadas de maior força. Se as quatro cartas da vaza estavam cobertas, recomeça quem abriu a vaza empatada. Três empates encerram a mão sem pontos no passo 5.
- **A5 — Abandono ou reinício (antes do passo 6 concluir a partida).** UC-S10 ou UC-S11 pode ser solicitado em qualquer fase ativa, inclusive durante o preparo ou um pedido pendente. Se confirmado, encerra-se esta execução do UC-S02. Se cancelado, volta à fase suspensa.

**Exceções**

- **E1 — Ação incompatível com a fase (passos 1 a 4).** O sistema rejeita a ação, exibe as ações disponíveis para o estado atual e preserva cartas, vez, pedidos e placar já confirmados.

### UC-S03 — Jogar carta

**Objetivo.** Usar uma carta na rodada atual.

**Ator principal.** Jogador.

**Gatilho.** Na sua vez, o jogador seleciona uma carta disponível.

**Pré-condições.** A rodada está em andamento, é a vez do jogador, ele tem cartas e a mesa aguarda uma jogada.

**Pós-condições.** Uma carta saiu da mão e ocupa a posição do jogador na rodada. O sistema pode liberar a vez seguinte ou apurar a rodada.

**Pós-condição de falha.** A tentativa rejeitada não consome carta nem avança a vez.

**Fluxo principal**

1. O sistema indica as cartas disponíveis para a vez atual.
2. O jogador escolhe qualquer carta restante para jogar aberta, independentemente de valor ou naipe.
3. O sistema valida se a carta está na mão, se o jogador ainda não jogou nessa vaza e se a vez está livre para jogar.
4. O sistema retira a carta da mão, coloca-a aberta na posição correta da mesa e registra o evento.
5. Com menos de quatro jogadas, o sistema libera a próxima posição. Com quatro, segue à apuração de UC-S02, passo 4. Na mão de ferro, aplica primeiro a revelação conjunta de UC-X02, passo 4.

**Fluxos alternativos**

- **A1 — Carta coberta (passo 2).** Na segunda ou terceira vaza de uma mão comum ou de onze, o jogador pode escolher UC-X01 e retomar no passo 5.
- **A2 — Vaza após empate (passo 1).** O sistema indica quem abre a vaza conforme UC-S02, A4. Na sua vez, o jogador mantém as opções normais de carta aberta ou coberta, conforme a modalidade.
- **A3 — Mão de ferro (passos 1 e 4).** O sistema apresenta os versos. O jogador escolhe por posição e o sistema coloca a carta pelo verso na mesa. A revelação ocorre quando os quatro jogam, conforme UC-X02.

**Exceções**

- **E1 — Fora da vez, pedido pendente ou carta indisponível (passo 3).** O sistema recusa a jogada e mantém o estado atual, inclusive quando a mesma carta é selecionada duas vezes.

### UC-S04 — Pedir aumento

**Objetivo.** Propor o aumento do valor da mão ao próximo valor permitido.

**Ator principal.** Jogador.

**Gatilho.** O jogador solicita Truco, Seis, Nove ou Doze.

**Pré-condições.** É a vez do jogador, a mão é comum, a carta dessa vez ainda não foi jogada e a dupla tem direito ao próximo aumento.

**Pós-condições.** O pedido foi aceito, recusado ou substituído por contraproposta. Enquanto houver pedido pendente, o turno permanece suspenso.

**Pós-condição de falha.** Nenhum pedido inválido é aberto e o valor confirmado é preservado.

**Fluxo principal**

1. O sistema oferece o próximo aumento da sequência **1 → 3 (Truco) → 6 → 9 → 12**. Enquanto a mão vale 1, qualquer dupla pode iniciar a negociação na vez de um de seus integrantes. Após um aceite, só a dupla que aceitou pode pedir o aumento seguinte na sua vez.
2. O jogador solicita o aumento.
3. O sistema valida a solicitação, anuncia o pedido e suspende a vez atual.
4. O primeiro bot de Eles na ordem de jogadas após o autor do pedido responde pela dupla. O sistema exibe a resposta e registra uma única decisão por pedido.
5. Se Eles aceita, o sistema confirma o novo valor, libera Eles para propor o próximo aumento numa vez válida e retoma a vez suspensa em UC-S02, passo 3.

**Fluxos alternativos**

- **A1 — Eles corre (passo 5).** A mão termina e Nós recebe o valor confirmado em UC-S02, passo 5. Correr do Truco vale 1 ponto para quem pediu. Correr de Seis, Nove ou Doze vale 3, 6 ou 9 pontos, respectivamente.
- **A2 — Eles aumenta (passo 5).** O sistema aceita implicitamente o valor que estava pendente, registra a proposta do próximo valor e abre UC-S05 para a resposta de Nós, preservando a vez suspensa.

**Exceções**

- **E1 — Aumento indisponível (passo 3).** O sistema recusa pedido fora da vez, após a jogada, com outro pedido pendente, em mão especial, acima de 12, fora da sequência ou sem direito da dupla. Vez, cartas e aposta são preservadas.

### UC-S05 — Responder pedido de aumento

**Objetivo.** Decidir pela dupla Nós se aceita, corre ou faz uma contraproposta.

**Ator principal.** Jogador.

**Gatilho.** Um bot propõe aumento para Nós, inclusive como contraproposta.

**Pré-condições.** O pedido está pendente e tem Nós como dupla desafiada. O jogador pode responder mesmo quando a vez suspensa é de um bot.

**Pós-condições.** O pedido foi resolvido ou substituído por uma contraproposta. A mão continua na vez suspensa após o aceite final ou termina após uma corrida.

**Pós-condição de falha.** Uma resposta inválida não resolve nem modifica a negociação vigente.

**Fluxo principal**

1. O sistema exibe o pedido, seu autor, o valor confirmado e as opções válidas: **Aceitar**, **Correr** e, até o pedido de Nove, **Aumentar**. As cartas e a vez permanecem congeladas enquanto houver pedido pendente.
2. O jogador escolhe **Aceitar**.
3. O sistema valida a resposta, confirma o valor pedido e encerra a negociação.
4. O sistema registra que Nós pode pedir o próximo aumento numa vez válida, se ainda houver aumento disponível, e retoma UC-S02, passo 3, na vez suspensa.

**Fluxos alternativos**

- **A1 — Correr (passo 2).** O sistema valida a resposta, encerra a mão e segue a UC-S02, passo 5, com o valor confirmado para Eles.
- **A2 — Aumentar (passo 2).** O sistema valida a resposta, confirma o valor que estava pendente e propõe o próximo valor para Eles. Se o bot aceita, a disputa retoma na vez suspensa com o novo valor e com direito de aumento de Eles, se houver. Se corre, a mão termina com o valor confirmado para Nós. Se aumenta novamente, volta ao passo 1 com a contraproposta de Eles.
- **A3 — Pedido de 12 (passo 1).** O sistema oferece apenas Aceitar e Correr.

**Exceções**

- **E1 — Resposta indisponível ou atrasada (validação dos passos 3, A1 e A2).** O sistema recusa a ação se o pedido já foi respondido, pertence a outra fase ou não admite a opção escolhida. O estado vigente permanece válido e visível.

### UC-S06 — Decidir mão de onze

**Objetivo.** Decidir se a dupla Nós joga por três pontos ou concede um ponto à dupla Eles.

**Ator principal.** Jogador.

**Gatilho.** A primeira rodada está prestes a começar e apenas Nós tem 11 pontos.

**Pré-condições.** A distribuição e a definição da vira já terminaram. Nenhuma carta dessa mão foi jogada.

**Pós-condições.** A primeira rodada pode ocorrer por três pontos ou a mão foi encerrada com um ponto para Eles. A autorização de ver as cartas do parceiro acabou.

**Pós-condição de falha.** Uma decisão rejeitada não atribui pontos nem altera a fase da mão.

**Fluxo principal**

1. O sistema anuncia a mão de onze, exibe ao jogador as cartas do parceiro e oferece **Jogar** e **Correr** com seus valores.
2. O jogador escolhe **Jogar**.
3. O sistema valida a decisão, volta a ocultar as cartas do parceiro e fixa a mão em 3 pontos.
4. O sistema continua UC-S02, passo 2, com os aumentos indisponíveis.

**Fluxos alternativos**

- **A1 — Correr (passo 2).** O sistema valida a escolha, oculta as cartas do parceiro e termina a mão. UC-S02, passo 5, atribui um ponto a Eles.

**Exceções**

- **E1 — Decisão obsoleta (passo 3 ou A1).** O sistema rejeita decisões de outra mão ou já registradas e preserva o estado vigente.

### UC-S07 — Acompanhar mesa e placar

**Objetivo.** Consultar as informações que ajudam a decidir e acompanhar a partida.

**Ator principal.** Jogador.

**Gatilho.** O jogador acessa a mesa de uma partida aberta.

**Pré-condições.** Existe uma mesa em preparação ou em disputa.

**Pós-condições.** O jogador vê as informações disponíveis para a fase atual e o estado da partida é preservado pela consulta.

**Pós-condição de falha.** Se a mesa já foi encerrada, o sistema apresenta o resultado disponível ou o menu.

**Fluxo principal**

1. O sistema apresenta o placar Nós × Eles, as posições da mesa, o pé e a posição de abertura da mão.
2. Durante a disputa, apresenta a vira, as manilhas, a rodada atual, a vez, as cartas da mesa, as cartas do humano, a quantidade restante de cada bot e o valor confirmado da mão.
3. O sistema atualiza a exibição a cada evento, identifica a fase e apresenta as jogadas e as decisões legais para o jogador.
4. O sistema exibe no histórico da partida as jogadas públicas, pedidos, respostas e resultados registrados. Cartas cobertas são identificadas pelo verso.

**Fluxos alternativos**

- **A1 — Pedido pendente (passo 3).** O sistema destaca quem pediu, o valor proposto e quem responde. Se for Nós, oferece UC-S05.
- **A2 — Mão especial (passo 2).** As cartas do parceiro só são abertas ao humano durante UC-S06. Na mão de ferro, tanto as cartas disponíveis quanto as já baixadas permanecem pelo verso até completar a vaza. A revelação conjunta atualiza a mesa e o histórico.

**Exceções**

- **E1 — Mesa encerrada (passo 1).** O sistema leva ao resultado se houver uma conclusão na sessão, ou à tela inicial quando não houver partida disponível.

### UC-S08 — Consultar regras

**Objetivo.** Ver as regras aplicadas na mesa.

**Ator principal.** Jogador.

**Gatilho.** O jogador seleciona **Regras**.

**Pré-condições.** A tela inicial ou a mesa está disponível.

**Pós-condições.** O jogador volta à tela de origem. Em uma partida ativa, a fase suspensa é retomada.

**Pós-condição de falha.** Uma consulta que não abre deixa a tela de origem disponível e a partida na fase atual.

**Fluxo principal**

1. O jogador solicita as regras na mesa.
2. O sistema suspende o avanço da partida e exibe ordem das cartas, vira, manilhas, carta coberta, empates, aumentos, pontuação, mão de onze e mão de ferro.
3. O jogador fecha a consulta.
4. O sistema retorna à mesa e retoma a fase que estava aberta, inclusive um pedido pendente.

**Fluxos alternativos**

- **A1 — Consulta na tela inicial (passos 1 e 4).** O sistema abre as mesmas regras sem uma partida ativa. Ao fechar, retorna à tela inicial com a configuração em preenchimento.

**Exceções**

- **E1 — Consulta indisponível (passo 2).** O sistema informa que a consulta não foi aberta e mantém a tela de origem.

### UC-S09 — Consultar resultado

**Objetivo.** Conhecer o resultado e escolher entre jogar novamente e voltar ao início.

**Ator principal.** Jogador.

**Gatilho.** Uma dupla alcança pelo menos 12 pontos ou o jogador confirma o abandono.

**Pré-condições.** O encerramento da partida foi registrado.

**Pós-condições.** O jogador viu o resultado e pode permanecer nele, voltar ao início ou solicitar outra partida em UC-S12.

**Pós-condição de falha.** Se a apresentação do resultado for interrompida, a partida permanece encerrada e seu resultado fica disponível durante a sessão.

**Fluxo principal**

1. O sistema encerra as ações da mesa anterior.
2. O sistema mostra **Vitória** ou **Derrota** a partir da dupla vencedora, o placar final, a quantidade de mãos concluídas e o maior aumento aceito, se houve.
3. O sistema oferece **Jogar novamente** e **Voltar ao menu**.
4. Se o jogador escolhe voltar, o sistema exibe a tela inicial.

**Fluxos alternativos**

- **A1 — Jogar novamente (passo 4).** O jogador solicita UC-S12.
- **A2 — Queda de uma série (passo 3).** O sistema retorna ao UC-S13, passo 4, para atualizar o placar de quedas, preparar a próxima queda ou apresentar o resultado da série.
- **A3 — Abandono (passo 2).** Quando acionado pelo UC-S10, o sistema apresenta o encerramento por desistência e o placar registrado. Os passos 3 e 4 são substituídos pelo retorno ao menu de UC-S10.

**Exceções**

- **E1 — Exibição interrompida (passos 2 a 4).** O resultado pode ser exibido novamente durante a sessão, sem recalcular os pontos nem iniciar outra partida.

### UC-S10 — Abandonar partida

**Objetivo.** Encerrar uma partida em andamento e retornar ao menu.

**Ator principal.** Jogador.

**Gatilho.** O jogador seleciona **Abandonar**.

**Pré-condições.** Existe uma partida ativa, inclusive em preparação.

**Pós-condições.** A partida está encerrada por desistência e o menu está disponível. Se o jogador cancela, retoma a partida da fase suspensa.

**Pós-condição de falha.** Uma confirmação obsoleta não encerra a mesa vigente.

**Fluxo principal**

1. O sistema suspende a fase atual e informa que confirmar o abandono encerra a partida como derrota.
2. O jogador confirma.
3. O sistema registra vitória de Eles por abandono, com o placar atual, descarta ações pendentes e informa o resultado (UC-S09, A3).
4. O jogador volta ao menu pela confirmação de retorno apresentada pelo sistema.

**Fluxos alternativos**

- **A1 — Cancelar (passo 2).** O jogador cancela e o sistema retoma a fase suspensa.
- **A2 — Série em andamento (passo 3).** O sistema atribui a queda em jogo a Eles, encerra a série por desistência conforme UC-S13 e apresenta o placar de quedas antes de prosseguir ao passo 4.

**Exceções**

- **E1 — Solicitação obsoleta (passo 2).** Se a solicitação pertencer a uma mesa encerrada ou substituída, o sistema a desconsidera e exibe a tela vigente.

### UC-S11 — Reiniciar partida

**Objetivo.** Trocar a partida atual por uma nova com a mesma configuração.

**Ator principal.** Jogador.

**Gatilho.** O jogador seleciona **Reiniciar**.

**Pré-condições.** Existe uma partida ativa.

**Pós-condições.** Em caso de confirmação, uma nova mesa começa em 0 × 0 com as mesmas configurações. Em caso de cancelamento ou falha na preparação, a mesa anterior pode ser retomada.

**Pós-condição de falha.** Uma tentativa malsucedida deixa acessível a mesa anterior na fase suspensa.

**Fluxo principal**

1. O sistema suspende a partida e informa que o jogo em andamento será descartado.
2. O jogador confirma.
3. O sistema executa UC-I01 com a mesma configuração. Após a preparação, substitui a mesa anterior e invalida suas ações pendentes.
4. O sistema exibe a nova mesa e segue a UC-S02.

**Fluxos alternativos**

- **A1 — Cancelar (passo 2).** A partida original é retomada na fase suspensa.
- **A2 — Série em andamento (passo 3).** O placar de quedas é preservado e apenas a queda atual recomeça em 0 × 0.

**Exceções**

- **E1 — Falha na preparação (passo 3).** O sistema informa que o reinício não foi concluído, oferece nova tentativa e permite voltar à mesa anterior.
- **E2 — Confirmação duplicada ou obsoleta (passo 3).** O sistema desconsidera a ação e mantém a mesa vigente.

### UC-S12 — Jogar novamente

**Objetivo.** Iniciar outra partida depois de ver o resultado.

**Ator principal.** Jogador.

**Gatilho.** O jogador escolhe **Jogar novamente** no resultado.

**Pré-condições.** Há uma partida concluída pelo placar ou uma série opcional concluída normalmente.

**Pós-condições.** Uma nova partida ou série, com o mesmo nome, nível e placar inicial 0 × 0, está em disputa.

**Pós-condição de falha.** O resultado anterior continua disponível para outra tentativa, se uma nova mesa ainda não tiver sido criada.

**Fluxo principal**

1. O jogador escolhe jogar novamente.
2. O sistema recupera nome e nível da partida anterior e executa UC-I01.
3. O sistema apresenta a nova mesa e inicia UC-S02.

**Fluxos alternativos**

- **A1 — Alterar configuração (antes do passo 1).** O jogador volta ao menu pelo UC-S09 e inicia outra partida pelo UC-S01 com os dados que escolher.
- **A2 — Revanche da série (passo 2).** Se a opção estiver na tela de resultado de uma série, o sistema segue UC-S13 com a mesma configuração e placar inicial de quedas 0 × 0.

**Exceções**

- **E1 — Falha na preparação (passo 2).** O sistema preserva o resultado anterior e permite nova tentativa.
- **E2 — Confirmação duplicada ou obsoleta (passo 2).** O sistema desconsidera a ação e mantém a mesa vigente.

### UC-S13 — Disputar série em quedas (opcional)

**Objetivo.** Disputar até três quedas com a mesma dupla e conhecer a vencedora da série.

**Ator principal.** Jogador.

**Gatilho.** O jogador confirma o modo **Série** na configuração, ou solicita revanche após concluir uma série.

**Pré-condições.** O modo opcional está disponível e há uma configuração válida.

**Pós-condições.** A vencedora da série foi registrada por alcançar duas quedas ou por desistência.

**Pós-condição de falha.** Uma falha ao preparar a mesa preserva o placar da série e as quedas já concluídas.

**Fluxo principal**

1. O sistema inicia o placar de quedas em 0 × 0.
2. O sistema prepara a mesa em 0 × 0 pontos (UC-I01).
3. O jogador disputa uma queda em UC-S02.
4. O sistema soma uma queda à dupla vencedora e exibe a situação da série.
5. Se nenhuma dupla tem duas quedas, o jogador confirma que deseja continuar e o sistema volta ao passo 2. Se uma dupla tem duas quedas, o sistema exibe o resultado final e oferece revanche ou retorno ao menu.

**Fluxos alternativos**

- **A1 — Reinício (passo 3).** UC-S11 refaz a queda atual em 0 × 0. Só a queda concluída será pontuada no passo 4.
- **A2 — Abandono (passo 3 ou intervalo do passo 5).** Durante a queda, vale o UC-S10 e a queda atual é atribuída a Eles. Se o jogador abandona entre quedas, o sistema pede confirmação e encerra a série por desistência com o placar de quedas já concluídas. Se cancela, o intervalo prossegue.

**Exceções**

- **E1 — Falha ao preparar uma queda (passo 2).** O sistema preserva a configuração e o placar de quedas, informa a falha e permite tentar preparar a mesma queda novamente.

## Casos de uso incluídos

### UC-I01 — Preparar mesa

**Objetivo.** Entregar uma mesa válida e pronta para a primeira mão.

**Contexto.** Executado pelo sistema em UC-S01, UC-S11, UC-S12 e UC-S13.

**Gatilho.** O caso de origem confirma a criação da mesa.

**Pré-condições.** A configuração da partida é válida.

**Pós-condições.** A nova mesa tem suas próprias quatro posições, duplas, placar 0 × 0 e pé inicial.

**Pós-condição de falha.** A mesa incompleta é descartada e o caso de origem recebe a falha.

**Fluxo principal**

1. O sistema coloca o jogador em Sul. O bot parceiro fica em Norte e usa o perfil Pistoleiro. Os bots Leste e Oeste usam o nível escolhido para os adversários: **Novato** escolhe entre ações legais com pouca avaliação de força, **Pistoleiro** avalia cartas e resultados já conhecidos e **Xerife** também considera as cartas públicas que já saíram e pode blefar.
2. O sistema forma **Nós** (Sul e Norte) e **Eles** (Leste e Oeste), inicia o placar em 0 × 0 e abre um histórico vazio.
3. O sistema sorteia o primeiro pé entre as quatro posições e retorna a mesa pronta ao caso de origem.

**Fluxos alternativos.** O caso de origem fornece configurações diferentes ao criar uma mesa pela primeira vez ou reaproveita as anteriores na revanche, no reinício e nas quedas seguintes.

**Exceções**

- **E1 — Preparação incompleta (passos 1 a 3).** O sistema descarta a preparação parcial e retorna a falha ao caso de origem. Uma mesa anterior só é substituída após a nova estar pronta.

### UC-I02 — Preparar mão

**Objetivo.** Entregar as cartas da nova mão e revelar a vira que determina as manilhas.

**Contexto.** Executado automaticamente em UC-S02 a cada nova mão.

**Gatilho.** UC-S02 inicia a mão com um pé definido.

**Pré-condições.** A partida está ativa, a mão anterior foi encerrada se existia e o placar da mão anterior está consolidado.

**Pós-condições.** Cada posição recebeu três cartas, a vira está visível e a mão está pronta para sua decisão inicial ou primeira rodada.

**Pós-condição de falha.** O placar e o pé são preservados. A mão só libera a decisão inicial ou a rodada após o preparo válido.

**Fluxo principal**

1. O sistema embaralha as 40 cartas do baralho comum, sem 8, 9, 10 e curingas. A posição à direita do pé abre a primeira vaza.
2. O sistema distribui uma carta por posição em três passagens, a partir de quem abre a vaza e na ordem de UC-S02, passo 3. A décima terceira carta é a vira.
3. O sistema revela a vira, identifica as manilhas pela ordem abaixo e exibe as três cartas próprias do jogador. As cartas dos bots permanecem ocultas até serem baixadas abertas ou exibidas durante a decisão autorizada de mão de onze.

**Ordem usada no passo 3**

Entre cartas comuns, da maior para a menor: **3 > 2 > A > K > J > Q > 7 > 6 > 5 > 4**. O naipe não desempata cartas comuns. As manilhas são as quatro cartas do valor logo acima da vira em força. Se a vira for **3**, as manilhas são os **4**. Qualquer manilha supera uma carta comum. Entre manilhas, a ordem é **Paus > Copas > Espadas > Ouros**.

**Fluxos alternativos**

- **A1 — Mão de ferro (passo 3).** O sistema exibe a vira e mantém ocultas todas as cartas distribuídas, inclusive as próprias do jogador. A disputa prossegue em UC-X02.

**Exceções**

- **E1 — Distribuição inválida ou incompleta (passos 2 e 3).** Se faltarem cartas, houver duplicata ou a vira tiver sido distribuída, o sistema refaz a preparação com o mesmo pé e placar antes de liberar qualquer ação. Se o erro persistir, informa a falha e permite tentar preparar a mesma mão novamente.

## Extensões

### UC-X01 — Jogar carta coberta

**Objetivo.** Gastar uma carta ocultando sua identidade dos demais participantes.

**Ator principal.** Jogador, no fluxo de UC-S03.

**Gatilho.** O jogador escolhe jogar uma carta coberta.

**Pré-condições.** É a vez do jogador na segunda ou terceira vaza de uma mão comum ou de onze. Há carta disponível e nenhum pedido pendente.

**Pós-condições.** A carta foi gasta na rodada, aparece pelo verso e é desconsiderada na comparação de força.

**Pós-condição de falha.** A tentativa de cobrir a carta é recusada sem consumi-la nem revelar sua identidade.

**Fluxo principal**

1. O jogador escolhe uma das cartas disponíveis e a opção **Jogar coberta**.
2. O sistema valida vez, carta e permissão de cobertura.
3. O sistema move a carta pelo verso para a mesa, registra a jogada como coberta e retorna a UC-S03, passo 5.

**Fluxos alternativos.** O jogador pode manter a escolha de jogar aberta antes de confirmar, pelo fluxo principal de UC-S03.

**Exceções**

- **E1 — Cobertura fora das condições (passo 2).** O sistema rejeita a jogada na primeira vaza, na mão de ferro, fora da vez ou com aumento pendente. A carta continua disponível quando o turno permitir uma nova escolha.

### UC-X02 — Jogar mão de ferro

**Objetivo.** Disputar às cegas a mão que pode decidir a partida.

**Ator principal.** Jogador, no fluxo de UC-S02.

**Gatilho.** UC-S02 termina o preparo da mão identificada com placar 11 × 11.

**Pré-condições.** As duas duplas têm 11 pontos no começo da mão, as cartas foram distribuídas ocultas e a vira está definida.

**Pós-condições.** O resultado retorna a UC-S02, passo 5, com 1 ponto para a dupla vencedora ou empate total sem pontos.

**Pós-condição de falha.** Uma ação inválida preserva a vez e mantém ocultas as cartas ainda disponíveis.

**Fluxo principal**

1. O sistema anuncia que todos jogam às cegas.
2. O sistema exibe a vira, os versos e a ordem de jogada. As opções de aumento, carta coberta e corrida de mão de onze ficam indisponíveis.
3. Na sua vez, o jogador escolhe uma posição de carta em UC-S03, A3. Os bots escolhem posições disponíveis sem usar força, valor ou naipe. O sistema recebe uma escolha por posição, mantendo todas as cartas baixadas pelo verso.
4. Depois da quarta jogada, o sistema mostra as quatro cartas ao mesmo tempo e apura a vaza pela regra de UC-S02, passo 4. Se a mão continuar, indica quem abre a próxima vaza e volta ao passo 3.
5. Quando uma dupla vence a mão, o sistema encaminha 1 ponto para ela em UC-S02, passo 5. O resultado final é de 12 × 11 a favor dessa dupla.

**Fluxos alternativos**

- **A1 — Canga com mão em disputa (passo 4).** Quem primeiro baixou uma das cartas empatadas de maior força abre a vaza seguinte. A seleção continua às cegas.
- **A2 — Três empates (passo 5).** O sistema encaminha o empate sem pontos ao passo 5 de UC-S02. O placar fica 11 × 11 e a próxima mão de ferro segue a rotação de UC-S02, passo 6.

**Exceções**

- **E1 — Ação vedada (passos 2 a 4).** O sistema rejeita a ação e mantém a rodada na etapa atual.

## Casos de uso essenciais e real

### UC-E01 — Entrar em uma partida

**Objetivo.** Entrar em uma mesa pronta para jogar.

**Ator principal.** Jogador.

**Gatilho.** O jogador decide começar uma partida.

**Pré-condições.** O jogo está disponível para uma nova partida.

**Pós-condições.** Há uma mesa válida com duas duplas e placar inicial 0 × 0.

**Pós-condição de falha.** O jogador pode corrigir ou repetir a solicitação sem criar mesas duplicadas.

| Passo | Intenção do jogador | Responsabilidade do sistema |
|---|---|---|
| 1 | Começar uma partida. | Apresentar as escolhas necessárias para montar a mesa. |
| 2 | Informar como quer ser identificado e a dificuldade dos adversários. | Validar as escolhas e aplicar os padrões quando cabíveis. |
| 3 | Confirmar a entrada. | Montar a mesa, identificar o pé e iniciar a preparação da primeira mão. |

**Fluxos alternativos.** No passo 2, o jogador pode aceitar os padrões.

**Exceções.** Nos passos 2 e 3, escolhas inválidas ou preparação incompleta são informadas. O jogador pode corrigir a configuração ou repetir a solicitação sem criar uma mesa duplicada.

**Caso de sistema correspondente.** UC-S01.

### UC-E02 — Participar de uma rodada

**Objetivo.** Contribuir com uma carta para a rodada atual.

**Ator principal.** Jogador.

**Gatilho.** Chega a vez do jogador.

**Pré-condições.** Há uma rodada ativa e o jogador tem cartas.

**Pós-condições.** A carta válida participa da rodada e a mesa segue para a próxima vez ou para a apuração.

**Pós-condição de falha.** Uma jogada inválida preserva a carta e a ordem da mesa.

| Passo | Intenção do jogador | Responsabilidade do sistema |
|---|---|---|
| 1 | Saber quais jogadas pode fazer. | Informar as escolhas legais da vez e o que pode ser visto naquela modalidade. |
| 2 | Escolher como usar uma carta. | Validar e aplicar a escolha, deixando a carta aberta ou coberta conforme a regra. |
| 3 | Acompanhar a sequência da rodada. | Atualizar a mesa e prosseguir para a próxima vez ou a apuração. |

**Fluxos alternativos.** No passo 2, o jogador pode manter a identidade da carta oculta por meio de UC-X01 quando houver permissão, ou escolher pelo verso em mão de ferro.

**Exceções.** No passo 2, ações incompatíveis com a vez, a modalidade ou o estado do jogo são recusadas e o sistema informa as escolhas disponíveis.

**Caso de sistema correspondente.** UC-S03.

### UC-R01 — Sentar à mesa pela tela inicial

**Objetivo.** Usar o painel da tela de entrada para começar uma partida.

**Ator principal.** Jogador.

**Gatilho.** O jogador acessa o painel **Procura-se um parceiro de truco**.

**Pré-condições.** A tela inicial do protótipo está disponível.

**Pós-condições.** A tela de entrada dá lugar à mesa montada com o nome e o nível escolhidos.

**Pós-condição de falha.** O painel continua disponível com os dados preenchidos se a mesa não abrir.

**Fluxo principal**

1. O sistema apresenta o campo **Seu nome, forasteiro** e a seleção **Fama dos adversários**.
2. O jogador informa o nome e escolhe **Novato**, **Pistoleiro** ou **Xerife**.
3. O jogador seleciona **Sentar à mesa**.
4. O sistema valida a configuração, abre a mesa e apresenta o placar 0 × 0.

**Fluxos alternativos**

- **A1 — Padrões (passo 2).** Se o jogador confirma sem digitar nome ou mudar o nível, o sistema usa **Forasteiro** e **Pistoleiro**.

**Exceções**

- **E1 — Falha ao abrir mesa (passo 4).** O sistema mantém os dados preenchidos e permite tentar de novo. Uma segunda confirmação durante a abertura da mesma mesa é desconsiderada.

**Caso de sistema correspondente.** UC-S01.
