/**
 * Malaysian Big Two — Authoritative Public vs. Private State Contract (big-two-state.js)
 * Enforces separation between public table state and private player hands
 * (Master GDD Section 16 & Rule 11).
 */

export function createInitialPublicMatchState({ matchId = null, roomId = null, players = [] } = {}) {
  return {
    matchId,
    roomId,
    gameMode: 'malaysian-big-two',
    matchStatus: 'waiting',
    roundNumber: 0,
    currentTurnSeat: null,
    currentPlayerId: null,
    leadPlayerId: null,
    currentCombination: null,
    passCount: 0,
    winnerId: null,
    players: players.map((p, index) => ({
      playerId: p.playerId,
      username: p.username,
      avatarId: p.avatarId,
      seatPosition: p.seatPosition ?? index,
      cardCount: 0,
      connectionStatus: p.connectionStatus || 'connected',
    })),
  };
}
