// PF2e Actor Wallet — reads/writes real character currency (pp/gp/sp/cp)
// so Tavern Games bets and payouts come directly from the player's coin pouch
// instead of a fake separate gold pool.

const COPPER_PER = { pp: 1000, gp: 100, sp: 10, cp: 1 };

export class TavernWallet {

  /**
   * Actors eligible to gamble with. Restricted to 'character' type (real PCs),
   * not NPCs/monsters — gambling with a random NPC's coin pouch isn't useful.
   * GMs see every player character in the world; regular players only see
   * characters they own.
   */
  static get ownedActors() {
    const characters = game.actors.filter(a => a.type === 'character');
    if (game.user.isGM) return characters;
    return characters.filter(a => a.isOwner);
  }

  /** Total wealth of an actor expressed in whole copper pieces. */
  static copperValue(actor) {
    if (!actor) return 0;
    // PF2e v5+ system path
    const coins = actor.inventory?.coins ?? actor.system?.coins ?? actor.system?.currency;
    if (!coins) return 0;
    if (typeof coins.copperValue === 'number') return coins.copperValue;
    // Manual fallback if copperValue getter isn't present
    return (coins.pp ?? 0) * COPPER_PER.pp
         + (coins.gp ?? 0) * COPPER_PER.gp
         + (coins.sp ?? 0) * COPPER_PER.sp
         + (coins.cp ?? 0) * COPPER_PER.cp;
  }

  /** Gold-piece value (rounded down) — what the games display and bet with. */
  static goldValue(actor) {
    return Math.floor(this.copperValue(actor) / 100);
  }

  /**
   * Adds (or removes, if negative) a gold-piece amount to/from the actor's
   * coin pouch, breaking it into pp/gp/sp/cp automatically via the PF2e API
   * when available, falling back to direct coin math otherwise.
   */
  static async addGold(actor, goldAmount) {
    if (!actor || goldAmount === 0) return;
    const copperDelta = Math.round(goldAmount * 100);

    // Prefer the PF2e system's own helpers if present — they handle
    // proper coin breakdown and won't go negative unexpectedly.
    if (copperDelta > 0 && typeof actor.inventory?.addCoins === 'function') {
      await actor.inventory.addCoins(this._copperToCoins(copperDelta));
      return;
    }
    if (copperDelta < 0 && typeof actor.inventory?.removeCoins === 'function') {
      await actor.inventory.removeCoins(this._copperToCoins(-copperDelta));
      return;
    }

    // Fallback: directly update the currency object
    const current = actor.system?.currency ?? actor.system?.coins ?? { pp: 0, gp: 0, sp: 0, cp: 0 };
    const currentCopper = this.copperValue(actor);
    const newCopper = Math.max(0, currentCopper + copperDelta);
    const newCoins = this._copperToCoins(newCopper);
    const path = actor.system?.currency ? 'system.currency' : 'system.coins';
    await actor.update({ [path]: newCoins });
  }

  static _copperToCoins(copper) {
    let remaining = Math.max(0, Math.round(copper));
    const pp = Math.floor(remaining / COPPER_PER.pp); remaining -= pp * COPPER_PER.pp;
    const gp = Math.floor(remaining / COPPER_PER.gp); remaining -= gp * COPPER_PER.gp;
    const sp = Math.floor(remaining / COPPER_PER.sp); remaining -= sp * COPPER_PER.sp;
    const cp = remaining;
    return { pp, gp, sp, cp };
  }

  /** Human readable coin breakdown string, e.g. "3 gp 4 sp 2 cp" */
  static formatCoins(actor) {
    const copper = this.copperValue(actor);
    const { pp, gp, sp, cp } = this._copperToCoins(copper);
    const parts = [];
    if (pp) parts.push(`${pp} pp`);
    if (gp || parts.length === 0) parts.push(`${gp} gp`);
    if (sp) parts.push(`${sp} sp`);
    if (cp) parts.push(`${cp} cp`);
    return parts.join(' ');
  }
}
