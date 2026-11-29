import type { Bot, Nivel } from '../dominio/bot.js';
import { BotNovato } from './novato.js';
import { BotPistoleiro } from './pistoleiro.js';
import { BotXerife } from './xerife.js';

export function criarBot(nivel: Nivel): Bot {
  switch (nivel) {
    case 'novato':
      return new BotNovato();
    case 'pistoleiro':
      return new BotPistoleiro();
    case 'xerife':
      return new BotXerife();
  }
}
