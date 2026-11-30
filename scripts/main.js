// PF2e Tavern Games - Main Entry
import { TavernGamesApp } from './tavern-app.js';

Hooks.once('init', () => {
  console.log('PF2e Tavern Games | Initializing');

  game.settings.register('pf2e-tavern-games', 'gmPlaysFree', {
    name: 'GM Plays Free',
    hint: 'When enabled, the GM never loses gold from these games (wins are still tracked normally).',
    scope: 'world',
    config: true,
    type: Boolean,
    default: true
  });

  game.settings.register('pf2e-tavern-games', 'houseEdge', {
    name: 'House Edge (Rig Difficulty)',
    hint: 'Nudges the odds in the house\'s favor for player rolls. 0% = fair odds, 50% = the house wins far more often. Does not affect the GM if "GM Plays Free" is on.',
    scope: 'world',
    config: true,
    type: Number,
    range: { min: 0, max: 50, step: 5 },
    default: 0
  });

  game.tavernGames = {
    app: null,
    open() {
      if (!this.app) this.app = new TavernGamesApp();
      this.app.render(true);
    }
  };
});

function injectTavernButton() {
  if (document.querySelector('#tvrn-sidebar-btn')) return;

  // v14: nav#sidebar-tabs > menu > li > button
  const menu = document.querySelector('#sidebar-tabs menu');
  if (!menu) return;

  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.id = 'tvrn-sidebar-btn';
  btn.type = 'button';
  btn.className = 'ui-control plain icon fa-solid fa-dice-d20';
  btn.setAttribute('data-tooltip', 'Tavern Games');
  btn.setAttribute('data-tooltip-direction', 'LEFT');
  btn.setAttribute('aria-label', 'Tavern Games');
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    game.tavernGames.open();
  });

  li.appendChild(btn);
  menu.appendChild(li);
  console.log('PF2e Tavern Games | Button injected');
}

Hooks.once('ready', () => {
  injectTavernButton();
  Hooks.on('renderSidebar', injectTavernButton);
  console.log('PF2e Tavern Games | Ready');
});
