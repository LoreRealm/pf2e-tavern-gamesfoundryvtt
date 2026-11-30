// Shared utilities for all Tavern Games

/**
 * Shows the result screen then waits for explicit player confirmation
 * before calling the reset callback. Replaces the "again" button with
 * a styled confirm prompt so results aren't skipped past accidentally.
 *
 * @param {HTMLElement} mountEl  - the game's root element
 * @param {string}      resultHTML - the already-rendered result area HTML
 * @param {Function}    onConfirm  - called when player confirms new round
 * @param {string}      confirmLabel - button text e.g. "Roll Again"
 */
export function awaitConfirm(mountEl, onConfirm, confirmLabel = 'Play Again') {
  const existing = mountEl.querySelector('.tvrn-confirm-bar');
  if (existing) return; // already showing

  const bar = document.createElement('div');
  bar.className = 'tvrn-confirm-bar';
  bar.innerHTML = `
    <span class="tvrn-confirm-prompt">Ready for another round?</span>
    <button type="button" class="tvrn-btn-primary tvrn-confirm-yes">${confirmLabel}</button>
    <button type="button" class="tvrn-btn-secondary tvrn-confirm-no">Leave Table</button>
  `;

  // Inject after the result area
  const resultArea = mountEl.querySelector('.tvrn-result-area');
  if (resultArea) {
    resultArea.appendChild(bar);
  } else {
    mountEl.appendChild(bar);
  }

  bar.querySelector('.tvrn-confirm-yes').addEventListener('click', () => {
    bar.remove();
    onConfirm();
  });

  bar.querySelector('.tvrn-confirm-no').addEventListener('click', () => {
    bar.remove();
    // Navigate back to lobby by re-rendering the app
    if (window._tavernApp) {
      window._tavernApp._activeGame = null;
      window._tavernApp.render(false);
    }
  });
}

/**
 * Returns true if the player has enough gold to place a bet.
 * Shows a warning notification if not.
 */
export function canAffordBet(app, bet) {
  if (app.gold <= 0) {
    showBrokeOverlay(app);
    return false;
  }
  return true;
}

/**
 * Replaces the bet area with a "you're broke" message instead of
 * letting them bet 0 or go negative.
 */
export function showBrokeOverlay(app) {
  // Just a notification — the bet controls will be disabled via gold check
  ui?.notifications?.warn("You don't have enough gold to play. Come back when your pockets aren't empty.");
}
