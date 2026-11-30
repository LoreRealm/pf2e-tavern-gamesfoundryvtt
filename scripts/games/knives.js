// KNIVESIES — Varisian Push-Your-Luck Dice Game
// Roll d6s, collect points, but rolling a 1 "cuts" you and you lose the round stake.
// Lore: A street game played by Sczarni, using bone-carved dice. 
// Rules:
//   - Bet any amount. Roll 3d6. Each die showing 2-6 scores its face value.
//   - Each 1 rolled is a "cut" — lose 5gp per cut from your round total.
//   - You may "hold" (bank your score) or "push" (roll again, keep all previous dice that scored).
//   - If all dice ever show 1 simultaneously → "Full Cut" → lose entire bet.
//   - Bank score > dealer's score (17) → win 1:1.

import { TavernRig } from '../tavern-rig.js';
import { awaitConfirm, canAffordBet } from '../game-utils.js';

export class KnivesGame {
  constructor(app, mountEl) {
    this.app = app;
    this.el = mountEl;
    this.bet = 10;
    this.dice = [];
    this.heldScore = 0;
    this.rolls = 0;
    this.phase = 'bet'; // bet | rolling | result
    this.resultMsg = '';
    this.lastResult = '';
    this.dealerTarget = 17;
  }

  mount() {
    this.render();
  }

  render() {
    const gold = this.app.gold;
    const maxBet = Math.min(gold, 100);

    let diceHTML = '';
    if (this.dice.length) {
      diceHTML = this.dice.map((d, i) => {
        const pip = d === 1 ? '<i class="fas fa-skull-crossbones"></i>' : d;
        const cut = d === 1 ? 'cut' : '';
        return `<div class="tvrn-die ${cut}" data-idx="${i}">${pip}</div>`;
      }).join('');
    }

    const roundScore = this.dice.filter(d => d > 1).reduce((a, b) => a + b, 0);
    const cuts = this.dice.filter(d => d === 1).length;
    const cutPenalty = cuts * 5;
    const netRound = Math.max(0, roundScore - cutPenalty);
    const totalIfHeld = this.heldScore + netRound;

    this.el.innerHTML = `
      <div class="tvrn-game knivesies">
        <div class="tvrn-game-header">
          <div class="tvrn-lore">"Roll until yer bleedin' or rich." — Sczarni saying</div>
          <div class="tvrn-gold-display"><i class="fas fa-coins"></i> ${gold} gp</div>
        </div>

        <div class="tvrn-scoreboard">
          <div class="tvrn-score-cell">
            <span class="tvrn-score-label">Banked</span>
            <span class="tvrn-score-value">${this.heldScore}</span>
          </div>
          <div class="tvrn-score-cell">
            <span class="tvrn-score-label">This Roll</span>
            <span class="tvrn-score-value ${cuts > 0 ? 'danger' : ''}">${netRound > 0 ? '+' : ''}${netRound}</span>
          </div>
          <div class="tvrn-score-cell">
            <span class="tvrn-score-label">Total</span>
            <span class="tvrn-score-value accent">${totalIfHeld}</span>
          </div>
          <div class="tvrn-score-cell">
            <span class="tvrn-score-label">Beat</span>
            <span class="tvrn-score-value">${this.dealerTarget}</span>
          </div>
        </div>

        ${this.phase === 'bet' ? `
          <div class="tvrn-bet-area">
            <label>Your wager:</label>
            <div class="tvrn-bet-controls">
              <button class="tvrn-btn-sm" id="bet-down">−5</button>
              <span class="tvrn-bet-display" id="bet-display">${this.bet} gp</span>
              <button class="tvrn-btn-sm" id="bet-up">+5</button>
            </div>
            <button class="tvrn-btn-primary ${this.app.gold <= 0 ? 'disabled' : ''}" id="knives-roll" ${this.app.gold <= 0 ? 'disabled' : ''}>Roll the Bones</button>
          </div>
        ` : ''}

        ${this.phase === 'rolling' ? `
          <div class="tvrn-dice-area">
            <div class="tvrn-dice-row">${diceHTML}</div>
            ${cuts > 0 ? `<div class="tvrn-cut-warning"><i class="fas fa-khanda"></i> ${cuts} cut${cuts > 1 ? 's' : ''}! −${cutPenalty} gp penalty</div>` : ''}
            <div class="tvrn-action-row">
              <button class="tvrn-btn-secondary" id="knives-hold">Hold (Bank ${totalIfHeld})</button>
              <button class="tvrn-btn-primary" id="knives-push">Push Luck (Roll Again)</button>
            </div>
          </div>
        ` : ''}

        ${this.phase === 'result' ? `
          <div class="tvrn-result-area">
            <div class="tvrn-result-msg ${this.lastResult}">${this.resultMsg}</div>
            {{! confirm injected by awaitConfirm }}
          </div>
        ` : ''}

        <div class="tvrn-rules-toggle">
          <details>
            <summary>Rules</summary>
            <p>Bet gold, then roll 3d6. Each 1 rolled costs you 5gp from your round total. <strong>Hold</strong> to bank your score, or <strong>Push</strong> to roll again and add to it. Beat the dealer's ${this.dealerTarget} to win 1:1 your bet. If all three dice show 1 — <em>Full Cut</em> — you lose your entire bet instantly.</p>
          </details>
        </div>
      </div>
    `;

    this._bindEvents();
  }

  _roll3d6() {
    return [1, 2, 3].map(() => Math.ceil(Math.random() * 6));
  }

  _bindEvents() {
    const $ = (sel) => this.el.querySelector(sel);

    const betUp = $('#bet-up');
    const betDown = $('#bet-down');
    const rollBtn = $('#knives-roll');
    const holdBtn = $('#knives-hold');
    const pushBtn = $('#knives-push');
    const againBtn = $('#knives-again');

    if (betUp) betUp.addEventListener('click', () => {
      this.bet = Math.min(this.bet + 5, Math.min(this.app.gold, 100));
      this.render();
    });
    if (betDown) betDown.addEventListener('click', () => {
      this.bet = Math.max(5, this.bet - 5);
      this.render();
    });

    if (rollBtn) rollBtn.addEventListener('click', () => {
      if (this.app.gold < this.bet) {
        ui.notifications.warn("Not enough gold!");
        return;
      }
      this.dice = this._roll3d6();
      this.rolls = 1;
      this.heldScore = 0;
      this.phase = 'rolling';
      this._checkFullCut();
    });

    if (holdBtn) holdBtn.addEventListener('click', () => {
      const roundScore = this.dice.filter(d => d > 1).reduce((a, b) => a + b, 0);
      const cuts = this.dice.filter(d => d === 1).length;
      const total = Math.max(0, this.heldScore + roundScore - cuts * 5);
      this._resolve(total);
    });

    if (pushBtn) pushBtn.addEventListener('click', () => {
      const roundScore = this.dice.filter(d => d > 1).reduce((a, b) => a + b, 0);
      const cuts = this.dice.filter(d => d === 1).length;
      this.heldScore = Math.max(0, this.heldScore + roundScore - cuts * 5);
      this.dice = this._roll3d6();
      this.rolls++;
      this._checkFullCut();
    });

    if (againBtn) againBtn.addEventListener('click', () => {
      this.phase = 'bet';
      this.heldScore = 0;
      this.dice = [];
      this.rolls = 0;
      this.bet = Math.min(this.bet, this.app.gold);
      this.render();
    });
  }

  _checkFullCut() {
    if (this.dice.every(d => d === 1)) {
      // Full Cut! GM-free play exempts the GM from this loss too
      TavernRig.deduct(this.app, this.bet);
      this.resultMsg = `<i class="fas fa-skull-crossbones"></i> Full Cut! You lose ${this.bet} gp!`;
      this.lastResult = 'lose';
      this.phase = 'result';
      ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Knivesies — Full Cut!</strong> ${this.app.actor?.name ?? game.user.name} lost ${this.bet} gp. The bones never lie.` });
    }
    this.render();
  }

  _resolve(total) {
    const fairWon = total > this.dealerTarget;
    const won = TavernRig.applyEdge(fairWon);

    if (won) {
      this.app.gold += this.bet;
      this.resultMsg = `<i class="fas fa-khanda"></i> You scored ${total} — won ${this.bet} gp!`;
      this.lastResult = 'win';
      ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Knivesies</strong> — ${this.app.actor?.name ?? game.user.name} scored ${total} and won ${this.bet} gp!` });
    } else {
      TavernRig.deduct(this.app, this.bet);
      this.resultMsg = `<i class="fas fa-tint"></i> Dealer holds ${this.dealerTarget}. You scored ${total} — lost ${this.bet} gp.`;
      this.lastResult = 'lose';
      ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Knivesies</strong> — ${this.app.actor?.name ?? game.user.name} scored ${total}, lost ${this.bet} gp to the house.` });
    }
    this.phase = 'result';
    this.render();
  }
}
