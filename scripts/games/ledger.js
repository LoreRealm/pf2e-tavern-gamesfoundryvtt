// ABADAR'S LEDGER — Absalom Counting Game
// Lore: Played in the counting houses and taverns of Absalom, blessed by merchants
//       who believe Abadar smiles on those who know when to stop.
// Rules:
//   - Standard deck concept: cards valued 1-10 (court cards = 10, Aces = 1 or 11)
//   - Suits: Crowns, Swords, Keys, Chalices (Golarion-flavored)
//   - Get closer to 21 than the Vault-Keeper (dealer) without going over.
//   - Blackjack (Abadar's Grace) on first two cards = 3:2 payout.
//   - Dealer hits on 16 or less, stands on 17+.

import { TavernRig } from '../tavern-rig.js';
import { awaitConfirm, canAffordBet } from '../game-utils.js';

const SUITS = ['fa-crown', 'fa-khanda', 'fa-key', 'fa-mug-saucer'];
const SUIT_NAMES = ['Crowns', 'Swords', 'Keys', 'Chalices'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function buildDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank });
    }
  }
  // Shuffle
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cardValue(rank) {
  if (['J', 'Q', 'K'].includes(rank)) return 10;
  if (rank === 'A') return 11;
  return parseInt(rank);
}

function handTotal(hand) {
  let total = hand.reduce((sum, c) => sum + cardValue(c.rank), 0);
  let aces = hand.filter(c => c.rank === 'A').length;
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

function isBlackjack(hand) {
  return hand.length === 2 && handTotal(hand) === 21;
}

function renderCard(card, hidden = false) {
  if (hidden) return `<div class="tvrn-card hidden"><i class="fas fa-question"></i></div>`;
  const isRed = card.suit === 'fa-crown' || card.suit === 'fa-mug-saucer';
  return `<div class="tvrn-card ${isRed ? 'red' : 'black'}">
    <span class="card-rank">${card.rank}</span>
    <span class="card-suit"><i class="fas ${card.suit}"></i></span>
  </div>`;
}

export class AbadarsLedgerGame {
  constructor(app, mountEl) {
    this.app = app;
    this.el = mountEl;
    this.bet = 10;
    this.deck = [];
    this.playerHand = [];
    this.dealerHand = [];
    this.phase = 'bet'; // bet | player | dealer | result
    this.resultMsg = '';
    this.lastResult = '';
  }

  mount() { this.render(); }

  _deal() {
    this.deck = buildDeck();
    this.playerHand = [this.deck.pop(), this.deck.pop()];
    this.dealerHand = [this.deck.pop(), this.deck.pop()];
  }

  render() {
    const gold = this.app.gold;
    const playerTotal = handTotal(this.playerHand);
    const dealerTotal = handTotal(this.dealerHand);
    const dealerVisible = this.phase === 'dealer' || this.phase === 'result';

    const playerCards = this.playerHand.map(c => renderCard(c)).join('');
    const dealerCards = this.dealerHand.length
      ? this.dealerHand.map((c, i) => renderCard(c, i === 1 && !dealerVisible)).join('')
      : '';

    this.el.innerHTML = `
      <div class="tvrn-game ledger">
        <div class="tvrn-game-header">
          <div class="tvrn-lore">"The Vault-Keeper always balances his books." — Absalom proverb</div>
          <div class="tvrn-gold-display"><i class="fas fa-coins"></i> ${gold} gp</div>
        </div>

        ${this.phase === 'bet' ? `
          <div class="tvrn-bet-area centered">
            <div class="tvrn-ledger-emblem"><i class="fas fa-key"></i></div>
            <label>Your wager:</label>
            <div class="tvrn-bet-controls">
              <button class="tvrn-btn-sm" id="ledger-bet-down">−5</button>
              <span class="tvrn-bet-display">${this.bet} gp</span>
              <button class="tvrn-btn-sm" id="ledger-bet-up">+5</button>
            </div>
            <button class="tvrn-btn-primary" id="ledger-deal">Open the Ledger</button>
          </div>
        ` : `
          <div class="tvrn-table">
            <div class="tvrn-hand-section">
              <div class="tvrn-hand-label">Vault-Keeper ${dealerVisible ? `(${dealerTotal})` : '(?)'}</div>
              <div class="tvrn-cards-row">${dealerCards}</div>
            </div>
            <div class="tvrn-hand-section">
              <div class="tvrn-hand-label">You (${playerTotal}${playerTotal > 21 ? ' — BUST' : ''})</div>
              <div class="tvrn-cards-row">${playerCards}</div>
            </div>
          </div>
        `}

        ${this.phase === 'player' ? `
          <div class="tvrn-action-row">
            <button class="tvrn-btn-secondary" id="ledger-stand">Stand</button>
            <button class="tvrn-btn-primary" id="ledger-hit">Hit</button>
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
            <p>Reach 21 without going over. Aces count as 1 or 11. <strong>Abadar's Grace</strong> (blackjack on first two cards) pays 3:2. The Vault-Keeper hits on 16 or less. Suits: ${SUIT_NAMES.join(', ')}.</p>
          </details>
        </div>
      </div>
    `;

    this._bindEvents();
  }

  _bindEvents() {
    const $ = (sel) => this.el.querySelector(sel);

    const betUp = $('#ledger-bet-up');
    const betDown = $('#ledger-bet-down');
    if (betUp) betUp.addEventListener('click', () => { this.bet = Math.min(this.bet + 5, Math.min(this.app.gold, 200)); this.render(); });
    if (betDown) betDown.addEventListener('click', () => { this.bet = Math.max(5, this.bet - 5); this.render(); });

    const dealBtn = $('#ledger-deal');
    if (dealBtn) dealBtn.addEventListener('click', () => {
      if (this.app.gold <= 0) { ui.notifications.warn("You're broke!"); return; }
      if (this.app.gold < this.bet) { this.bet = this.app.gold; }
      this._deal();
      const playerBJ = isBlackjack(this.playerHand);
      const dealerBJ = isBlackjack(this.dealerHand);
      if (playerBJ || dealerBJ) {
        this.phase = 'result';
        this._resolveBlackjacks(playerBJ, dealerBJ);
      } else {
        this.phase = 'player';
      }
      this.render();
    });

    const hitBtn = $('#ledger-hit');
    if (hitBtn) hitBtn.addEventListener('click', () => {
      this.playerHand.push(this.deck.pop());
      if (handTotal(this.playerHand) > 21) {
        this.phase = 'result';
        TavernRig.deduct(this.app, this.bet);
        this.resultMsg = `<i class="fas fa-money-bill-wave"></i> Bust! You scored ${handTotal(this.playerHand)} — lost ${this.bet} gp.`;
        this.lastResult = 'lose';
        ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Abadar's Ledger</strong> — ${this.app.actor?.name ?? game.user.name} busted at ${handTotal(this.playerHand)} and lost ${this.bet} gp.` });
      }
      this.render();
    });

    const standBtn = $('#ledger-stand');
    if (standBtn) standBtn.addEventListener('click', () => {
      this.phase = 'dealer';
      this._dealerPlay();
    });

    if (this.phase === 'result') {
      awaitConfirm(this.el, () => {
        this.phase = 'bet';
        this.playerHand = [];
        this.dealerHand = [];
        this.bet = Math.min(Math.max(5, this.bet), Math.max(5, this.app.gold));
        this.render();
      }, 'New Round');
    }
  }

  _resolveBlackjacks(playerBJ, dealerBJ) {
    if (playerBJ && dealerBJ) {
      this.resultMsg = `<i class="fas fa-handshake"></i> Both show Abadar's Grace — no winner.`;
      this.lastResult = 'push';
      ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Abadar's Ledger</strong> — ${this.app.actor?.name ?? game.user.name}: both sides show blackjack. Push.` });
    } else if (playerBJ) {
      const win = Math.floor(this.bet * 1.5);
      const wins = TavernRig.applyEdge(true);
      if (wins) {
        this.app.gold += win;
        this.resultMsg = `<i class="fas fa-key"></i> Abadar's Grace! Blackjack — you win ${win} gp!`;
        this.lastResult = 'win';
        ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Abadar's Ledger</strong> — ${this.app.actor?.name ?? game.user.name} hit blackjack and won ${win} gp!` });
      } else {
        TavernRig.deduct(this.app, this.bet);
        this.resultMsg = `<i class="fas fa-key"></i> Abadar's Grace! But the Vault-Keeper's books don't balance in your favor — you lose ${this.bet} gp.`;
        this.lastResult = 'lose';
        ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Abadar's Ledger</strong> — ${this.app.actor?.name ?? game.user.name} drew blackjack but lost ${this.bet} gp.` });
      }
    } else {
      TavernRig.deduct(this.app, this.bet);
      this.resultMsg = `<i class="fas fa-key"></i> Vault-Keeper shows Abadar's Grace. You lose ${this.bet} gp.`;
      this.lastResult = 'lose';
      ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Abadar's Ledger</strong> — Vault-Keeper blackjack. ${this.app.actor?.name ?? game.user.name} lost ${this.bet} gp.` });
    }
  }

  _dealerPlay() {
    while (handTotal(this.dealerHand) <= 16) {
      this.dealerHand.push(this.deck.pop());
    }
    this._resolveStand();
  }

  _resolveStand() {
    const p = handTotal(this.playerHand);
    const d = handTotal(this.dealerHand);
    this.phase = 'result';

    const fairWon = d > 21 || p > d;

    if (p === d) {
      this.resultMsg = `<i class="fas fa-scale-balanced"></i> Both score ${p} — the Ledger balances. Push.`;
      this.lastResult = 'push';
      ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Abadar's Ledger</strong> — ${this.app.actor?.name ?? game.user.name}: push at ${p}.` });
    } else {
      const won = TavernRig.applyEdge(fairWon);
      if (won) {
        this.app.gold += this.bet;
        this.resultMsg = `<i class="fas fa-circle-check"></i> You scored ${p}, Vault-Keeper ${d > 21 ? 'busts' : `scored ${d}`} — won ${this.bet} gp!`;
        this.lastResult = 'win';
        ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Abadar's Ledger</strong> — ${this.app.actor?.name ?? game.user.name} won ${this.bet} gp (${p} vs ${d}).` });
      } else {
        TavernRig.deduct(this.app, this.bet);
        this.resultMsg = `<i class="fas fa-book"></i> Vault-Keeper scores ${d} to your ${p} — lost ${this.bet} gp.`;
        this.lastResult = 'lose';
        ChatMessage.create({ content: `<i class="fas fa-dice-d6"></i> <strong>Abadar's Ledger</strong> — ${this.app.actor?.name ?? game.user.name} lost ${this.bet} gp (${p} vs ${d}).` });
      }
    }
    this.render();
  }
}
