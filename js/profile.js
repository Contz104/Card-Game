/**
 * BIG TWO CLUB — Player Profile Module (profile.js)
 *
 * Phase 1 defines the player profile schema and local state holder.
 * Phase 3 connects this module to Firebase Anonymous Authentication
 * and persistent Realtime Database player profiles.
 */

const DEFAULT_PROFILE = Object.freeze({
  userId: null,
  username: 'Guest Player',
  avatarId: 'spade-knight',
  accountStatus: 'unauthenticated',
  stats: {
    totalMatches: 0,
    totalWins: 0,
    totalLosses: 0,
    winRate: 0,
    bestWinningStreak: 0,
    totalCardsPlayed: 0,
    favouriteGameMode: 'malaysian-big-two',
  },
});

export class ProfileManager {
  constructor() {
    this._profile = structuredClone(DEFAULT_PROFILE);
    this._listeners = new Set();
  }

  getProfile() {
    return structuredClone(this._profile);
  }

  /**
   * Updates display state; authoritative persistence is wired in Phase 3.
   */
  updateProfile(patch) {
    this._profile = {
      ...this._profile,
      ...patch,
      stats: {
        ...this._profile.stats,
        ...(patch.stats || {}),
      },
    };
    for (const listener of this._listeners) {
      listener(this.getProfile());
    }
    return this.getProfile();
  }

  subscribe(listener) {
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }
}
