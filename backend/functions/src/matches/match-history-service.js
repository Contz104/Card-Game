/**
 * BIG TWO CLUB — Authoritative Anonymous Guest Match History Service (match-history-service.js)
 * Phase 7 Sections 3, 8, 9 & 10:
 * - Stores completed match summaries keyed by anonymous guest `sessionId` (never permanent accounts).
 * - Only completed matches (`resultStatus === 'COMPLETED'`) are accepted; cancelled/incomplete games are rejected.
 * - Prevents duplicate match records by `matchId` per session.
 * - Enforces configurable maximum (default: 50 recent matches per guest session).
 * - Protects history endpoints with server-issued opaque history tokens (no cross-session peeking!).
 * - Never stores private hands or sensitive credentials.
 */

import { issueSessionToken, verifySessionToken } from '../shared/token-service.js';

export const MAX_HISTORY_PER_SESSION = 50;

export class MatchHistoryError extends Error {
  constructor(code, message, statusCode = 400) {
    super(message);
    this.name = 'MatchHistoryError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

function isValidSessionId(sessionId) {
  return typeof sessionId === 'string' && /^sess_[a-z0-9]{16,40}$/i.test(sessionId);
}

export class MatchHistoryService {
  constructor({ maxMatchesPerSession = MAX_HISTORY_PER_SESSION } = {}) {
    this._maxPerSession = Math.max(1, Number(maxMatchesPerSession) || MAX_HISTORY_PER_SESSION);
    this._recordsBySession = new Map(); // sessionId -> Map<matchId, MatchRecord>
    this._tokenHashBySession = new Map(); // sessionId -> tokenHash (for authorized reads/clears)
  }

  /**
   * Registers or returns an authorization token for an anonymous guest session.
   * If already bound to a tokenHash, callers must either prove the existing token or use a new guest sessionId
   * (prevents an attacker from claiming another player's sessionId!).
   */
  issueOrVerifyHistoryToken(sessionId, existingToken = null) {
    if (!isValidSessionId(sessionId)) {
      throw new MatchHistoryError('INVALID_SESSION', 'Valid guest sessionId is required.', 400);
    }

    const storedHash = this._tokenHashBySession.get(sessionId);
    if (storedHash) {
      if (existingToken && verifySessionToken(existingToken, storedHash)) {
        return { sessionId, historyToken: existingToken, existing: true };
      }
      throw new MatchHistoryError(
        'UNAUTHORIZED_HISTORY',
        'Session history is already bound to another verified client token.',
        403
      );
    }

    const { token, hash } = issueSessionToken();
    this._tokenHashBySession.set(sessionId, hash);
    return { sessionId, historyToken: token, existing: false };
  }

  /**
   * Allows trusted backend modules (e.g. RoomManagerBackend) to authorize an existing room token hash
   * for reading match history seamlessly.
   */
  registerTrustedTokenHash(sessionId, tokenHash) {
    if (isValidSessionId(sessionId) && typeof tokenHash === 'string' && !this._tokenHashBySession.has(sessionId)) {
      this._tokenHashBySession.set(sessionId, tokenHash);
    }
  }

  _requireAuthorizedSession(sessionId, token) {
    if (!isValidSessionId(sessionId)) {
      throw new MatchHistoryError('INVALID_SESSION', 'Valid guest sessionId is required.', 400);
    }
    const storedHash = this._tokenHashBySession.get(sessionId);
    if (!storedHash || !token || !verifySessionToken(token, storedHash)) {
      throw new MatchHistoryError('UNAUTHORIZED_HISTORY', 'Invalid or missing session history credential.', 403);
    }
  }

  /**
   * Trusted server-only write: saves a completed match summary for every participating human guest session.
   * Rejects incomplete/cancelled matches, strips any private fields, deduplicates by `matchId`, and enforces 50-match cap.
   */
  recordCompletedMatch(matchSummary, participantSessions = []) {
    if (!matchSummary || matchSummary.resultStatus !== 'COMPLETED') {
      return { recorded: false, reason: 'NOT_COMPLETED' };
    }
    if (!matchSummary.matchId || !matchSummary.winner) {
      return { recorded: false, reason: 'INVALID_SUMMARY' };
    }

    // Build strictly sanitized public summary (ZERO private hands!)
    const baseRecord = {
      matchId: String(matchSummary.matchId),
      roomCode: String(matchSummary.roomCode || 'SOLO'),
      gameMode: String(matchSummary.gameMode || 'big-two'),
      completedAt: Number(matchSummary.completedAt) || Date.now(),
      startedAt: Number(matchSummary.startedAt) || Number(matchSummary.completedAt) || Date.now(),
      durationMs: Math.max(0, Number(matchSummary.durationMs) || 0),
      totalCardsPlayed: Math.max(0, Number(matchSummary.totalCardsPlayed) || 0),
      totalTurns: Math.max(0, Number(matchSummary.totalTurns) || 0),
      winnerSeat: Number(matchSummary.winner.seatNumber),
      winnerId: matchSummary.winner.isAI
        ? `ai_seat_${matchSummary.winner.seatNumber}`
        : String(matchSummary.winner.winnerKey || `seat_${matchSummary.winner.seatNumber}`),
      winnerName: String(matchSummary.winner.playerName),
      winnerType: matchSummary.winner.isAI ? 'AI' : 'Human',
      humanCount: Number(matchSummary.humanCount) || 0,
      aiCount: Number(matchSummary.aiCount) || 0,
      playerCount: Number(matchSummary.playerCount) || 4,
      resultStatus: 'COMPLETED',
      playerSummaries: (matchSummary.playerSummaries || []).map((p) => ({
        seatNumber: Number(p.seatNumber),
        playerName: String(p.playerName),
        isAI: Boolean(p.isAI),
        aiDifficulty: p.aiDifficulty || null,
        remainingCards: Number(p.remainingCards) || 0,
        placement: Number(p.placement) || 4,
        isWinner: Boolean(p.isWinner),
        finalStatus: String(p.finalStatus || ''),
      })),
      standings: (matchSummary.standings || []).map((s) => ({
        seatNumber: Number(s.seatNumber),
        playerName: String(s.playerName),
        isAI: Boolean(s.isAI),
        aiDifficulty: s.aiDifficulty || null,
        remainingCards: Number(s.remainingCards) || 0,
        placement: Number(s.placement) || 4,
        finalStatus: String(s.finalStatus || ''),
      })),
    };

    let recordedCount = 0;

    for (const participant of participantSessions) {
      const sid = participant?.sessionId;
      if (!isValidSessionId(sid)) continue;

      if (!this._recordsBySession.has(sid)) {
        this._recordsBySession.set(sid, new Map());
      }
      const map = this._recordsBySession.get(sid);

      // Deduplicate by matchId
      if (map.has(baseRecord.matchId)) continue;

      const seat = Number(participant.seatNumber);
      const localSummary = baseRecord.playerSummaries.find((p) => p.seatNumber === seat);
      const personalRecord = {
        ...structuredClone(baseRecord),
        localSeatNumber: seat,
        localOutcome: seat === baseRecord.winnerSeat ? 'WIN' : 'LOSS',
        localPlacement: localSummary?.placement ?? null,
      };

      map.set(baseRecord.matchId, personalRecord);
      recordedCount += 1;

      // Enforce configurable max limit (default 50): prune oldest by completedAt
      if (map.size > this._maxPerSession) {
        const sorted = Array.from(map.values()).sort((a, b) => b.completedAt - a.completedAt);
        const keep = sorted.slice(0, this._maxPerSession);
        const prunedMap = new Map(keep.map((rec) => [rec.matchId, rec]));
        this._recordsBySession.set(sid, prunedMap);
      }
    }

    return { recorded: recordedCount > 0, recordedCount };
  }

  getSessionHistory({ sessionId, token }) {
    this._requireAuthorizedSession(sessionId, token);
    const map = this._recordsBySession.get(sessionId);
    if (!map) return [];
    return Array.from(map.values())
      .sort((a, b) => b.completedAt - a.completedAt)
      .map((r) => structuredClone(r));
  }

  getMatchDetail({ sessionId, token, matchId }) {
    this._requireAuthorizedSession(sessionId, token);
    const map = this._recordsBySession.get(sessionId);
    const record = map?.get(String(matchId || ''));
    if (!record) {
      throw new MatchHistoryError('MATCH_NOT_FOUND', 'Match record not found for this guest session.', 404);
    }
    return structuredClone(record);
  }

  clearSessionHistory({ sessionId, token }) {
    this._requireAuthorizedSession(sessionId, token);
    const previousCount = this._recordsBySession.get(sessionId)?.size || 0;
    this._recordsBySession.delete(sessionId);
    return { cleared: true, removedCount: previousCount };
  }

  exportDatabaseSnapshot(sessionId) {
    const map = this._recordsBySession.get(sessionId);
    const out = {};
    if (!map) return out;
    for (const [matchId, rec] of map.entries()) {
      out[matchId] = {
        gameMode: rec.gameMode,
        completedAt: rec.completedAt,
        duration: rec.durationMs,
        winner: {
          seatNumber: rec.winnerSeat,
          displayName: rec.winnerName,
          type: rec.winnerType,
        },
        playerSummaries: rec.playerSummaries,
        standings: rec.standings,
      };
    }
    return out;
  }
}
