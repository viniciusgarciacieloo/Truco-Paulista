/** Ação incompatível com a fase atual (UC-S02, E1). O estado da partida é preservado. */
export class AcaoInvalida extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'AcaoInvalida';
  }
}

/** Ação enviada para uma versão antiga da mesa (confirmação repetida ou obsoleta). */
export class AcaoObsoleta extends Error {
  constructor(mensagem = 'Esta ação pertence a um momento que já passou na mesa.') {
    super(mensagem);
    this.name = 'AcaoObsoleta';
  }
}

/** Dados de configuração inválidos (UC-S01, E1). */
export class ConfiguracaoInvalida extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ConfiguracaoInvalida';
  }
}

/** Falha ao preparar mesa ou mão (UC-I01 E1, UC-I02 E1). */
export class FalhaNaPreparacao extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'FalhaNaPreparacao';
  }
}
