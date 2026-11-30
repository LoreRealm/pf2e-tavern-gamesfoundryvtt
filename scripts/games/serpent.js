// SERPENT'S COIL — Naga-Cursed Card Game
// Lore: Said to have been invented by a trapped naga as a way to drain adventurers
//       of their gold before they could reach her lair. Played in Jalmeray and Vudra.
// Rules:
//   - You and the Serpent (dealer) each draw a single card (1-13).
//   - You see YOUR card. The Serpent's card is hidden.
//   - You must decide: HIGHER (your card beats dealer), LOWER (dealer's beats yours), or COIL (tie).
//   - Correct → win 1:1. COIL correct → win 4:1. Wrong → lose bet.
//   - Special: if you draw a Serpent card (value 7) you may "Shed" — discard and draw again once.
//   - If both draw 7 → "Double Coil" → all bets pay 8:1 to COIL bettors, others lose.

import { TavernRig } from '../tavern-rig.js';
import { awaitConfirm, canAffordBet } from '../game-utils.js';

const CARD_NAMES = {
  1: 'The Fool', 2: 'Two Shadows', 3: 'Three Scales', 4: 'Four Fangs',
  5: 'Five Voids', 6: 'Six Curses', 7: 'The Serpent', 8: 'Eight Jewels',
  9: 'Nine Tongues', 10: 'Ten Moons', 11: 'The Naga', 12: 'The Dreamer', 13: 'The Coil'
};

function drawCard() { return Math.ceil(Math.random() * 13); }

function cardIcon(v) {
  if (v === 7) return '<i class="fas fa-bahai"></i>';
  if (v === 13) return '<i class="fas fa-water"></i>';
  if (v === 11) return '<i class="fas fa-eye"></i>';
  if (v === 1) return '<i class="fas fa-question"></i>';
  return `${v}`;
}

export class SerpentsCoilGame {
  constructor(app, mountEl) {
    this.app = app;
    this.el = mountEl;
    this.bet = 10;
    this.playerCard = null;
    this.dealerCard = null;
    this.prediction = null; // 'higher' | 'lower' | 'coil'
    this.hasShed = false;
    this.phase = 'bet'; // bet | predict | shed | result
    this.resultMsg = '';
    this.lastResult = '';
  }

  mount() { this.render(); }

  render() {
    const gold = this.app.gold;
    const pc = this.playerCard;
    const canShed = pc === 7 && !this.hasShed && this.phase === 'predict';

    this.el.innerHTML = `
      <div class="tvrn-game serpent">
        <div class="tvrn-game-header">
          <div class="tvrn-lore">"She never loses. She only waits." — Jalmeray warning</div>
          <div class="tvrn-gold-display"><i class="fas fa-coins"></i> ${gold} gp</div>
        </div>

        ${this.phase === 'bet' ? `
          <div class="tvrn-bet-area centered">
            <div class="tvrn-serpent-eye"><i class="fas fa-eye"></i></div>
            <label>Your wager:</label>
            <div class="tvrn-bet-controls">
              <button class="tvrn-btn-sm" id="scoil-bet-down">−5</button>
              <span class="tvrn-bet-display">${this.bet} gp</span>
              <button class="tvrn-btn-sm" id="scoil-bet-up">+5</button>
            </div>
            <button class="tvrn-btn-primary" id="scoil-draw">Draw Your Card</button>
          </div>
        ` : ''}

        ${this.phase === 'predict' ? `
          <div class="tvrn-coil-table">
            <div class="tvrn-coil-cards">
              <div class="tvrn-coil-card-wrap">
                <div class="tvrn-coil-card player-card">
                  <div class="coil-card-val">${cardIcon(pc)}</div>
                  <div class="coil-card-name">${CARD_NAMES[pc]}</div>
                  <div class="coil-card-num">${pc}</div>
                </div>
                <div class="tvrn-card-label">Your card</div>
              </div>
              <div class="tvrn-vs">vs</div>
              <div class="tvrn-coil-card-wrap">
                <div class="tvrn-coil-card hidden-card"><i class="fas fa-bahai"></i></div>
                <div class="tvrn-card-label">The Serpent's card</div>
              </div>
            </div>
            ${canShed ? `<div class="tvrn-shed-notice"><i class="fas fa-bahai"></i> You drew The Serpent! You may <strong>Shed</strong> and draw a new card once.</div>` : ''}
            <p class="tvrn-inst">Is your card higher, lower, or tied with the Serpent's?</p>
            <div class="tvrn-prediction-row">
              <button class="tvrn-pred-btn ${this.prediction === 'lower' ? 'selected' : ''}" id="pred-lower"><i class="fas fa-arrow-down"></i> Lower</button>
              <button class="tvrn-pred-btn coil-btn ${this.prediction === 'coil' ? 'selected' : ''}" id="pred-coil"><i class="fas fa-water"></i> Coil (4:1)</button>
              <button class="tvrn-pred-btn ${this.prediction === 'higher' ? 'selected' : ''}" id="pred-higher"><i class="fas fa-arrow-up"></i> Higher</button>
            </div>
            <div class="tvrn-action-row">
              ${canShed ? `<button class="tvrn-btn-secondary" id="scoil-shed">Shed <i class="fas fa-bahai"></i></button>` : ''}
              <button class="tvrn-btn-primary ${this.prediction === null ? 'disabled' : ''}" id="scoil-reveal">Reveal</button>
            </div>
          </div>
        ` : ''}

        ${this.phase === 'result' ? `
          <div class="tvrn-coil-table">
            <div class="tvrn-coil-cards">
              <div class="tvrn-coil-card-wrap">
                <div class="tvrn-coil-card player-card">
                  <div class="coil-card-val">${cardIcon(pc)}</div>
                  <div class="coil-card-name">${CARD_NAMES[pc]}</div>
                  <div class="coil-card-num">${pc}</div>
                </div>
                <div class="tvrn-card-label">Your card</div>
              </div>
              <div class="tvrn-vs">vs</div>
              <div class="tvrn-coil-card-wrap">
                <div class="tvrn-coil-card dealer-card">
                  <div class="coil-card-val">${cardIcon(this.dealerCard)}</div>
                  <div class="coil-card-name">${CARD_NAMES[this.dealerCard]}</div>
                  <div class="coil-card-num">${this.dealerCard}</div>
                </div>
                <div class="tvrn-card-label">Serpent's card</div>
              </div>
            </div>
            <div class="tvrn-result-area">
              <div class="tvrn-result-msg ${this.lastResult}">${this.resultMsg}</div>
              {{! confirm injected by awaitConfirm }}
            </div>
          </div>
        ` : ''}

        <div class="tvrn-rules-toggle">
          <details>
            <summary>Rules</summary>
            <p>Draw one card (1–13). Predict if the Serpent's hidden card is <strong>Higher</strong>, <strong>Lower</strong>, or <strong>Coil</strong> (tied). Correct pays 1:1. Coil pays 4:1. Drawing <em>The Serpent</em> (7) lets you shed and redraw once. Both drawing 7 triggers Double Coil — Coil bettors win 8:1, all others lose.</p>
          </details>
        </div>
      </div>
    `;

    this._bindEvents();
  }

  _bindEvents() {
    const $ = (sel) => this.el.querySelector(sel);

    const betUp = $('#scoil-bet-up');
    const betDown = $('#scoil-bet-down');
    if (betUp) betUp.addEventListener('click', () => { this.bet = Math.min(this.bet + 5, Math.min(this.app.gold, 100)); this.render(); });
    if (betDown) betDown.addEventListener('click', () => { this.bet = Math.max(5, this.bet - 5); this.render(); });

    const drawBtn = $('#scoil-draw');
    if (drawBtn) drawBtn.addEventListener('click', () => {
      if (this.app.gold <= 0) { ui.notifications.warn("You're broke!"); return; }
      if (this.app.gold < this.bet) { this.bet = this.app.gold; }
      this.playerCard = drawCard();
      this.dealerCard = drawCard();
      this.hasShed = false;
      this.prediction = null;
      this.phase = 'predict';
      this.render();
    });

    const predLower = $('#pred-lower');
    const predCoil = $('#pred-coil');
    const predHigher = $('#pred-higher');
    if (predLower) predLower.addEventListener('click', () => { this.prediction = 'lower'; this.render(); });
    if (predCoil) predCoil.addEventListener('click', () => { this.prediction = 'coil'; this.render(); });
    if (predHigher) predHigher.addEventListener('click', () => { this.prediction = 'higher'; this.render(); });

    const shedBtn = $('#scoil-shed');
    if (shedBtn) shedBtn.addEventListener('click', () => {
      this.playerCard = drawCard();
      this.hasShed = true;
      this.prediction = null;
      this.render();
    });

    const revealBtn = $('#scoil-reveal');
    if (revealBtn) revealBtn.addEventListener('click', () => {
      if (!this.prediction) return;
      this._resolve();
    });

    if (this.phase === 'result') {
      awaitConfirm(this.el, () => {
        this.phase = 'bet';
        this.playerCard = null;
        this.dealerCard = null;
        this.prediction = null;
        this.hasShed = false;
        this.bet = Math.min(Math.max(5, this.bet), Math.max(5, this.app.gold));
        this.render();
      }, 'Draw Again');
    }
  }

  _resolve() {
    const pc = this.playerCard;
    let dc = this.dealerCard;
    const pred = this.prediction;

    // Double Coil special
    if (pc === 7 && dc === 7) {
      const wins = pred === 'coil' ? TavernRig.applyEdge(true) : false;
      if (wins) {
        const win = this.bet * 8;
        this.app.gold += win;
        this.resultMsg = `<i class="fas fa-bahai"></i><i class="fas fa-bahai"></i> Double Coil! Both drew The Serpent — won ${win} gp!`;
        this.lastResult = 'win';
        ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Serpent's Coil</strong> — ${this.app.actor?.name ?? game.user.name} hit the Double Coil! Won ${win} gp!` });
      } else {
        TavernRig.deduct(this.app, this.bet);
        this.resultMsg = `<i class="fas fa-bahai"></i><i class="fas fa-bahai"></i> Double Coil! The Serpent claims your ${this.bet} gp.`;
        this.lastResult = 'lose';
        ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Serpent's Coil</strong> — Double Coil! ${this.app.actor?.name ?? game.user.name} lost ${this.bet} gp.` });
      }
      this.phase = 'result';
      this.render();
      return;
    }

    let actual = pc > dc ? 'higher' : pc < dc ? 'lower' : 'coil';
    let fairWon = pred === actual;
    let won = TavernRig.applyEdge(fairWon);

    // If the house edge flips a fair win into a loss, the Serpent "redraws"
    // her card to a value that actually beats the player's prediction —
    // keeps the displayed card internally consistent with the result.
    if (fairWon && !won) {
      const losingCards = [];
      for (let v = 1; v <= 13; v++) {
        const outcome = pc > v ? 'higher' : pc < v ? 'lower' : 'coil';
        if (outcome !== pred) losingCards.push(v);
      }
      if (losingCards.length) {
        dc = losingCards[Math.floor(Math.random() * losingCards.length)];
        this.dealerCard = dc;
        actual = pc > dc ? 'higher' : pc < dc ? 'lower' : 'coil';
      }
    }

    const payout = pred === 'coil' ? this.bet * 4 : this.bet;

    if (won) {
      this.app.gold += payout;
      this.resultMsg = `<i class="fas fa-circle-check"></i> ${CARD_NAMES[dc]} (${dc}) — you called it! Won ${payout} gp.`;
      this.lastResult = 'win';
      ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Serpent's Coil</strong> — ${this.app.actor?.name ?? game.user.name} won ${payout} gp. (${pc} vs ${dc}, called ${pred})` });
    } else {
      TavernRig.deduct(this.app, this.bet);
      this.resultMsg = `<i class="fas fa-circle-xmark"></i> ${CARD_NAMES[dc]} (${dc}) — you called ${pred}, result was ${actual}. Lost ${this.bet} gp.`;
      this.lastResult = 'lose';
      ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Serpent's Coil</strong> — ${this.app.actor?.name ?? game.user.name} lost ${this.bet} gp. (${pc} vs ${dc}, called ${pred}, was ${actual})` });
    }

    this.phase = 'result';
    this.render();
  }
}
