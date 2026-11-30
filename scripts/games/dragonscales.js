// DRAGONSCALES — Tian Xia Tile Betting Game
// Lore: Brought to the Inner Sea by Tian merchants, played with carved ivory tiles
//       bearing dragon, phoenix, serpent, and kirin symbols. 
// Rules:
//   - Four symbols: Dragon, Phoenix, Serpent, Kirin
//   - Three tiles are drawn randomly. Bet on which symbol appears most (or "Chaos" = all different).
//   - Dragon beats Phoenix, Phoenix beats Serpent, Serpent beats Kirin, Kirin beats Dragon (cycle).
//   - Payouts: correct majority symbol → 1:1 | "Chaos" bet + chaos result → 3:1 | Dragon triple → 5:1

import { TavernRig } from '../tavern-rig.js';
import { awaitConfirm, canAffordBet } from '../game-utils.js';

const SYMBOLS = ['fa-dragon', 'fa-fire', 'fa-bahai', 'fa-star'];
const NAMES   = ['Dragon', 'Phoenix', 'Serpent', 'Kirin'];
const PAYOUTS = { normal: 1, chaos: 3, triple_dragon: 5 };

function symIcon(i) { return `<i class="fas ${SYMBOLS[i]}"></i>`; }

export class DragonscalesGame {
  constructor(app, mountEl) {
    this.app = app;
    this.el = mountEl;
    this.bet = 10;
    this.betChoice = null; // 0-3 = symbol index, 4 = chaos
    this.tiles = [];
    this.phase = 'bet'; // bet | result
    this.resultMsg = '';
    this.lastResult = '';
  }

  mount() { this.render(); }

  _drawTiles() {
    return [0, 1, 2].map(() => Math.floor(Math.random() * 4));
  }

  _majority(tiles) {
    const counts = [0, 0, 0, 0];
    tiles.forEach(t => counts[t]++);
    const max = Math.max(...counts);
    if (max === 1) return null; // chaos
    return counts.indexOf(max);
  }

  render() {
    const gold = this.app.gold;

    const tileHTML = this.tiles.map(t =>
      `<div class="tvrn-tile sym-${t}">${symIcon(t)}<span>${NAMES[t]}</span></div>`
    ).join('');

    const betChoiceHTML = [...NAMES.map((n, i) =>
      `<button class="tvrn-bet-choice ${this.betChoice === i ? 'selected' : ''}" data-choice="${i}">
        ${symIcon(i)} ${n} <em>(1:1)</em>
      </button>`
    ),
    `<button class="tvrn-bet-choice chaos ${this.betChoice === 4 ? 'selected' : ''}" data-choice="4">
      <i class="fas fa-water"></i> Chaos <em>(3:1)</em>
    </button>`
    ].join('');

    this.el.innerHTML = `
      <div class="tvrn-game dragonscales">
        <div class="tvrn-game-header">
          <div class="tvrn-lore">"The tiles remember every dynasty." — Tian merchant proverb</div>
          <div class="tvrn-gold-display"><i class="fas fa-coins"></i> ${gold} gp</div>
        </div>

        ${this.phase === 'bet' ? `
          <div class="tvrn-ds-bet">
            <p class="tvrn-inst">Choose a symbol to bet on, then wager:</p>
            <div class="tvrn-bet-choices">${betChoiceHTML}</div>
            <div class="tvrn-bet-controls">
              <button class="tvrn-btn-sm" id="ds-bet-down">−5</button>
              <span class="tvrn-bet-display">${this.bet} gp</span>
              <button class="tvrn-btn-sm" id="ds-bet-up">+5</button>
            </div>
            <button class="tvrn-btn-primary ${this.betChoice === null ? 'disabled' : ''}" id="ds-draw">Draw Tiles</button>
          </div>
        ` : ''}

        ${this.phase === 'result' ? `
          <div class="tvrn-tiles-row">${tileHTML}</div>
          <div class="tvrn-result-area">
            <div class="tvrn-result-msg ${this.lastResult}">${this.resultMsg}</div>
            {{! confirm injected by awaitConfirm }}
          </div>
        ` : ''}

        <div class="tvrn-rules-toggle">
          <details>
            <summary>Rules</summary>
            <p>Three tiles are drawn. Bet on which symbol appears most, or bet <strong>Chaos</strong> (all different). Correct prediction wins 1:1. Chaos correct wins 3:1. Three Dragons pays 5:1 to any Dragon bettor. Dragon triple is the only override — it beats all other results.</p>
          </details>
        </div>
      </div>
    `;

    this._bindEvents();
  }

  _bindEvents() {
    const $ = (sel) => this.el.querySelector(sel);
    const $$ = (sel) => this.el.querySelectorAll(sel);

    $$('.tvrn-bet-choice').forEach(btn => {
      btn.addEventListener('click', () => {
        this.betChoice = parseInt(btn.dataset.choice);
        this.render();
      });
    });

    const betUp = $('#ds-bet-up');
    const betDown = $('#ds-bet-down');
    if (betUp) betUp.addEventListener('click', () => { this.bet = Math.min(this.bet + 5, Math.min(this.app.gold, 100)); this.render(); });
    if (betDown) betDown.addEventListener('click', () => { this.bet = Math.max(5, this.bet - 5); this.render(); });

    const drawBtn = $('#ds-draw');
    if (drawBtn) drawBtn.addEventListener('click', () => {
      if (this.betChoice === null) return;
      if (this.app.gold <= 0) { ui.notifications.warn("You're broke!"); return; }
      if (this.app.gold < this.bet) { this.bet = this.app.gold; }
      this.tiles = this._drawTiles();
      this._resolve();
    });

    if (this.phase === 'result') {
      awaitConfirm(this.el, () => {
        this.phase = 'bet';
        this.tiles = [];
        this.betChoice = null;
        this.bet = Math.min(Math.max(5, this.bet), Math.max(5, this.app.gold));
        this.render();
      }, 'Draw Again');
    }
  }

  _resolve() {
    const majority = this._majority(this.tiles);
    const isTripleDragon = this.tiles.every(t => t === 0);
    const isChaos = majority === null;
    let won = false;
    let payout = 0;

    if (isTripleDragon) {
      // Triple dragon — Dragon bettors win 5:1, everyone else loses
      if (this.betChoice === 0) {
        payout = this.bet * PAYOUTS.triple_dragon;
        won = true;
        this.resultMsg = `<i class="fas fa-dragon"></i> Triple Dragon! You win ${payout} gp!`;
      } else {
        this.resultMsg = `<i class="fas fa-dragon"></i> Triple Dragon! The house claims all.`;
      }
    } else if (isChaos) {
      if (this.betChoice === 4) {
        payout = this.bet * PAYOUTS.chaos;
        won = true;
        this.resultMsg = `<i class="fas fa-water"></i> Chaos! All different — you win ${payout} gp!`;
      } else {
        this.resultMsg = `<i class="fas fa-water"></i> Chaos! No majority — ${NAMES[this.betChoice]} bettors lose.`;
      }
    } else {
      if (this.betChoice === majority) {
        payout = this.bet * PAYOUTS.normal;
        won = true;
        this.resultMsg = `${symIcon(majority)} ${NAMES[majority]} rules! You win ${payout} gp.`;
      } else {
        this.resultMsg = `${symIcon(majority)} ${NAMES[majority]} rules — you bet on ${NAMES[this.betChoice]}. Lost ${this.bet} gp.`;
      }
    }

    won = TavernRig.applyEdge(won);

    if (won) {
      this.app.gold += payout;
      this.lastResult = 'win';
      ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Dragonscales</strong> — ${this.app.actor?.name ?? game.user.name} won ${payout} gp! ${this.resultMsg}` });
    } else {
      TavernRig.deduct(this.app, this.bet);
      this.lastResult = 'lose';
      // If the house edge flipped a fair win into a loss, override the message so it doesn't claim a win
      if (payout > 0) {
        this.resultMsg = `${this.resultMsg.split('—')[0] || this.resultMsg} The house narrows its eyes — you lose ${this.bet} gp instead.`;
      }
      ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Dragonscales</strong> — ${this.app.actor?.name ?? game.user.name} lost ${this.bet} gp. ${this.resultMsg}` });
    }

    this.phase = 'result';
    this.render();
  }
}
