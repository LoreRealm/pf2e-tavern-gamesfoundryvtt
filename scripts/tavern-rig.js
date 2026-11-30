// Shared house-edge and GM-free-play logic for all Tavern Games

export const TavernRig = {

  /** Is the current user exempt from losing gold? */
  get gmFree() {
    return game.user.isGM && game.settings.get('pf2e-tavern-games', 'gmPlaysFree');
  },

  /** Current house edge as a 0-1 fraction (setting is stored 0-50 as a percent). */
  get houseEdge() {
    const pct = game.settings.get('pf2e-tavern-games', 'houseEdge') ?? 0;
    return pct / 100;
  },

  /**
   * Given a "fair" win/loss boolean, applies the house edge by potentially
   * flipping a win into a loss. Never flips a loss into a win.
   * GM is exempt when gmFree is active — always returns the fair result for them.
   */
  applyEdge(fairWon) {
    if (!fairWon) return false;
    if (this.gmFree) return true;
    const edge = this.houseEdge;
    if (edge <= 0) return true;
    // Roll to see if the house "catches" this win and flips it to a loss
    return Math.random() >= edge;
  },

  /**
   * Deducts a bet from the app's gold pool, unless the current user is
   * a free-playing GM, in which case the deduction is skipped entirely.
   */
  deduct(app, amount) {
    if (this.gmFree) return;
    app.gold -= amount;
  }
};
