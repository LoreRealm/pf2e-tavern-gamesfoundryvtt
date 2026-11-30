// Tavern Games App Shell
import { KnivesGame } from './games/knives.js';
import { DragonscalesGame } from './games/dragonscales.js';
import { AbadarsLedgerGame } from './games/ledger.js';
import { SerpentsCoilGame } from './games/serpent.js';
import { TavernWallet } from './tavern-wallet.js';

export const GAMES = {
  knives: {
    id: 'knives',
    label: "Knivesies",
    sub: "A Varisian dice game",
    icon: "fas fa-khanda",
    cls: KnivesGame,
    origin: "Played in Varisian camps and Sczarni gambling dens across the Inner Sea.",
    howToPlay: [
      "Place your bet, then roll three six-sided dice.",
      "Each die showing 2–6 scores its face value toward your total.",
      "Each die showing 1 is a <strong>Cut</strong> — it subtracts 5 gold from your round total.",
      "If all three dice show 1 at once, it's a <strong>Full Cut</strong> — you lose your entire bet instantly.",
      "After each roll you may <strong>Hold</strong> (bank your current total) or <strong>Push</strong> (roll again and add to it).",
      "If your banked total beats the dealer's score of <strong>17</strong>, you win 1:1 your bet."
    ]
  },
  dragonscales: {
    id: 'dragonscales',
    label: "Dragonscales",
    sub: "Tian Xia tile betting",
    icon: "fas fa-dragon",
    cls: DragonscalesGame,
    origin: "Brought to the Inner Sea by Tian merchants — a game of omens and carved ivory.",
    howToPlay: [
      "Four symbols: <strong>Dragon, Phoenix, Serpent, Kirin</strong>. Before the draw, bet on which symbol will appear most among three drawn tiles.",
      "Bet <strong>Chaos</strong> if you think all three tiles will show different symbols.",
      "Three tiles are revealed. If your symbol appears most, you win <strong>1:1</strong>.",
      "A correct <strong>Chaos</strong> bet pays <strong>3:1</strong>.",
      "If all three tiles show the <strong>Dragon</strong>, Dragon bettors win <strong>5:1</strong> — everyone else loses.",
      "The Dragon triple is the only result that overrides a majority — it beats all other outcomes."
    ]
  },
  ledger: {
    id: 'ledger',
    label: "Abadar's Ledger",
    sub: "Absalom counting game",
    icon: "fas fa-balance-scale",
    cls: AbadarsLedgerGame,
    origin: "A favourite of Absalom counting houses — merchants believe Abadar rewards those who know when to stop.",
    howToPlay: [
      "Place your bet. You and the Vault-Keeper (dealer) are each dealt two cards from a Golarion deck: Crowns, Swords, Keys, and Chalices.",
      "Number cards are worth their face value. Court cards (J, Q, K) are worth <strong>10</strong>. Aces count as <strong>1 or 11</strong>, whichever helps you most.",
      "Your goal: reach <strong>21</strong> or get closer to it than the dealer without going over.",
      "Choose <strong>Hit</strong> to draw another card, or <strong>Stand</strong> to hold your total.",
      "If you go over 21 you <strong>Bust</strong> and lose your bet immediately.",
      "The dealer must hit on 16 or less and stand on 17 or more.",
      "Two-card <strong>21</strong> (Abadar's Grace) pays <strong>3:2</strong>. A tied score is a <strong>Push</strong> — no one wins."
    ]
  },
  serpent: {
    id: 'serpent',
    label: "Serpent's Coil",
    sub: "Naga-cursed card game",
    icon: "fas fa-infinity",
    cls: SerpentsCoilGame,
    origin: "Said to have been invented by a trapped naga in Jalmeray to drain adventurers before they reached her lair.",
    howToPlay: [
      "Place your bet. One card is drawn for you (1–13) and one hidden card for the Serpent.",
      "You can see your card but not the Serpent's. Predict whether the Serpent's card is <strong>Higher</strong>, <strong>Lower</strong>, or <strong>Coil</strong> (tied).",
      "A correct Higher or Lower prediction wins <strong>1:1</strong>.",
      "A correct <strong>Coil</strong> prediction wins <strong>4:1</strong>.",
      "If you draw <strong>The Serpent (7)</strong>, you may <strong>Shed</strong> — discard your card and draw a fresh one once per round.",
      "If both you and the Serpent draw a 7, it's a <strong>Double Coil</strong> — Coil bettors win <strong>8:1</strong>, all others lose."
    ]
  }
};

export class TavernGamesApp extends Application {
  constructor(options = {}) {
    super(options);
    this._activeGame = null;
    this._previewGame = null; // game being previewed before play
    this._actor = null;
    this._pendingGold = null; // null = trust live actor data; number = optimistic local override

    // Auto-select if the user owns exactly one eligible actor
    const owned = TavernWallet.ownedActors;
    if (owned.length === 1) this._actor = owned[0];
  }

  static get defaultOptions() {
    return foundry.utils.mergeObject(super.defaultOptions, {
      id: 'pf2e-tavern-games',
      title: 'Tavern Games',
      template: 'modules/pf2e-tavern-games/templates/tavern-shell.html',
      width: 700,
      height: 560,
      resizable: true,
      classes: ['pf2e-tavern-games']
    });
  }

  getData() {
    const gmFree = game.user.isGM && game.settings.get('pf2e-tavern-games', 'gmPlaysFree');
    const ownedActors = TavernWallet.ownedActors;
    return {
      games: Object.values(GAMES),
      activeGame: this._activeGame,
      previewGame: this._previewGame ? GAMES[this._previewGame] : null,
      gold: this.gold,
      coinBreakdown: this._actor ? TavernWallet.formatCoins(this._actor) : '',
      gmFree,
      actor: this._actor,
      ownedActors,
      needsActorSelect: !this._actor && ownedActors.length > 0,
      noActors: ownedActors.length === 0
    };
  }

  /** The actor currently selected to gamble with. */
  get actor() {
    return this._actor;
  }

  /** Current gold-piece balance. Uses a local cache for instant synchronous
   *  reads (games mutate then immediately re-render), reconciled from the
   *  actor's real coin pouch whenever it's out of sync. */
  get gold() {
    if (!this._actor) return 0;
    const live = TavernWallet.goldValue(this._actor);
    // If nothing's pending, trust the live actor value (picks up external changes)
    if (this._pendingGold === null) return live;
    return this._pendingGold;
  }

  /**
   * Setting gold updates the local cache instantly (so synchronous game
   * logic sees the new value right away) and writes the delta to the
   * actor's real coin pouch in the background.
   */
  set gold(v) {
    if (!this._actor) return;
    const target = Math.max(0, Math.round(v));
    const before = this.gold;
    const delta = target - before;
    this._pendingGold = target;
    if (delta === 0) return;
    TavernWallet.addGold(this._actor, delta).then(() => {
      // Once the write lands, drop the cache so future reads reflect
      // the authoritative actor value (picks up rounding from coin breakdown)
      this._pendingGold = null;
      if (this.rendered) this.render(false);
    });
  }

  selectActor(actorId) {
    const actor = game.actors.get(actorId);
    if (!actor) return;
    this._actor = actor;
    this._pendingGold = null;
    this.render(false);
  }

  activateListeners(html) {
    super.activateListeners(html);

    // Use delegated events on the root element so clicks still work
    // after render(false) replaces inner content
    html.on('change', '.tvrn-actor-select', (e) => {
      this.selectActor(e.target.value);
    });

    html.on('click', '.tvrn-game-card', (e) => {
      const id = e.currentTarget.dataset.gameId;
      this._previewGame = id;
      this.render(false);
    });

    html.on('click', '.tvrn-preview-play', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._openGame(this._previewGame);
    });

    html.on('click', '.tvrn-preview-back', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._previewGame = null;
      this.render(false);
    });

    html.on('click', '.tvrn-back', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._activeGame = null;
      this._previewGame = null;
      this.render(false);
    });

    html.on('click', '.tvrn-change-actor', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this._actor = null;
      this._pendingGold = null;
      this.render(false);
    });
  }

  _openGame(id) {
    if (!this._actor) {
      ui.notifications.warn('Select a character to gamble with first.');
      return;
    }
    const def = GAMES[id];
    if (!def) return;
    this._previewGame = null;
    this._activeGame = id;
    this.render(false);
  }

  // Called after render to mount game into .tvrn-game-mount
  _injectGame(html) {
    const mount = html.find('.tvrn-game-mount');
    if (!mount.length || !this._activeGame) return;
    const def = GAMES[this._activeGame];
    const instance = new def.cls(this, mount[0]);
    instance.mount();
  }

  render(force, options) {
    const result = super.render(force, options);
    return result;
  }

  _onRender(context, options) { /* v12 hook */ }

  // Foundry calls this after the template is injected
  async _renderInner(data) {
    const html = await super._renderInner(data);
    // Expose this app so game-utils.js awaitConfirm "Leave Table" can navigate back
    window._tavernApp = this;
    if (this._activeGame && this._actor) {
      setTimeout(() => {
        const mount = this.element.find('.tvrn-game-mount');
        if (!mount.length) return;
        const def = GAMES[this._activeGame];
        const instance = new def.cls(this, mount[0]);
        instance.mount();
      }, 0);
    }
    return html;
  }
}
