/**
 * BIG TWO CLUB — Anonymous Guest Match History Service (src/services/history/match-history-service.js)
 * Phase 7 Sections 3, 4, 8, 9 & 10:
 * - Temporary guest-session match history (max 50 matches per guest session; NO permanent accounts).
 * - Only accepts authoritative completed matches (`resultStatus === 'COMPLETED'`), deduplicates by `matchId`,
 *   rejects cancelled/incomplete games, and strips any private hand fields.
 * - Syncs with backend `/api/history` when available using server-issued history tokens or room tokens.
 * - Automatically clears stale local history when the guest session expires or is cleared.
 */

import { readRawEnv } from '../../config/environment.js';
import { SESSION_EVENTS } from '../session/session-manager.js';

export const DEFAULT_MAX_GUEST_HISTORY = 50;
const HISTORY_KEY_PREFIX = 'big-two-club:guest-history:v1:';

export function formatMatchDuration(durationMs = 0) {
  const totalSec = Math.max(0, Math.round((Number(durationMs) || 0) / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function buildShareableMatchSummary(result) {
  if (!result) return '';
  const winnerName = result.winnerName || result.winner?.playerName || 'Winner';
  const winnerType = result.winnerType || result.winner?.winnerType || (result.winner?.isAI ? 'AI' : 'Human');
  const duration = formatMatchDuration(result.durationMs);
  const mode = result.gameModeName || 'Malaysian Big Two (Dai Di)';
  const standingsText = (result.standings || [])
    .map((s) => `#${s.placement || '-'} ${s.playerName}${s.isAI ? ' (AI)' : ''} — ${s.finalStatus || `${s.remainingCards} cards left`}`)
    .join('\n');

  return [
    `BIG TWO CLUB — Match Result`,
    `Mode: ${mode}`,
    `Room: ${result.roomCode || 'LIVE'}`,
    `Winner: ${winnerName} (${winnerType})`,
    `Duration: ${duration} | Cards Played: ${result.totalCardsPlayed ?? 0}`,
    `Players: ${result.humanCount ?? 0} Human, ${result.aiCount ?? 0} AI`,
    standingsText ? `Standings:\n${standingsText}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function sanitizeMatchRecord(raw) {
  if (!raw || raw.resultStatus !== 'COMPLETED' || !raw.matchId) return null;
  const winnerObj = raw.winner || {};
  return {
    matchId: String(raw.matchId),
    roomCode: String(raw.roomCode || 'LIVE'),
    gameMode: String(raw.gameMode || 'big-two'),
    gameModeName: String(raw.gameModeName || 'Malaysian Big Two (Dai Di)'),
    resultStatus: 'COMPLETED',
    startedAt: Number(raw.startedAt) || Number(raw.completedAt) || Date.now(),
    completedAt: Number(raw.completedAt) || Date.now(),
    durationMs: Math.max(0, Number(raw.durationMs) || 0),
    totalCardsPlayed: Math.max(0, Number(raw.totalCardsPlayed) || 0),
    totalTurns: Math.max(0, Number(raw.totalTurns) || 0),
    winnerSeat: Number(raw.winnerSeat ?? winnerObj.seatNumber ?? 1),
    winnerId: String(raw.winnerId || (winnerObj.isAI ? `ai_seat_${winnerObj.seatNumber}` : `seat_${winnerObj.seatNumber || 1}`)),
    winnerName: String(raw.winnerName || winnerObj.playerName || 'Winner'),
    winnerType: String(raw.winnerType || winnerObj.winnerType || (winnerObj.isAI ? 'AI' : 'Human')),
    humanCount: Number(raw.humanCount ?? 0),
    aiCount: Number(raw.aiCount ?? 0),
    playerCount: Number(raw.playerCount ?? 4),
    localSeatNumber: raw.localSeatNumber ?? null,
    localOutcome: raw.localOutcome === 'WIN' || raw.localOutcome === 'LOSS' ? raw.localOutcome : null,
    localPlacement: raw.localPlacement ?? null,
    standingRuleNote: String(
      raw.standingRuleNote || '1st place emptied all 13 cards; remaining seats ordered by fewest cards left.'
    ),
    playerSummaries: (raw.playerSummaries || raw.standings || []).map((p) => ({
      seatNumber: Number(p.seatNumber),
      playerName: String(p.playerName),
      isAI: Boolean(p.isAI),
      aiDifficulty: p.aiDifficulty || null,
      remainingCards: Number(p.remainingCards) || 0,
      placement: Number(p.placement) || 4,
      isWinner: Boolean(p.isWinner || p.remainingCards === 0),
      finalStatus: String(p.finalStatus || (p.remainingCards === 0 ? 'WINNER' : `${p.remainingCards} cards left`)),
    })),
    standings: (raw.standings || raw.playerSummaries || []).map((s) => ({
      seatNumber: Number(s.seatNumber),
      playerName: String(s.playerName),
      isAI: Boolean(s.isAI),
      aiDifficulty: s.aiDifficulty || null,
      remainingCards: Number(s.remainingCards) || 0,
      placement: Number(s.placement) || 4,
      isWinner: Boolean(s.isWinner || s.remainingCards === 0),
      finalStatus: String(s.finalStatus || (s.remainingCards === 0 ? 'WINNER' : `${s.remainingCards} cards left`)),
    })),
  };
}

export class ClientMatchHistoryService {
  constructor({
    apiBaseUrl = null,
    sessionManager,
    roomService = null,
    eventBus = null,
    storage = typeof globalThis !== 'undefined' ? globalThis.localStorage : null,
    maxMatches = DEFAULT_MAX_GUEST_HISTORY,
    fetchImpl = typeof globalThis !== 'undefined' ? globalThis.fetch?.bind(globalThis) : null,
  } = {}) {
    const env = readRawEnv();
    this._apiBaseUrl = apiBaseUrl !== null ? apiBaseUrl : String(env.VITE_ROOM_API_URL || '').replace(/\/+$/, '');
    this._sessions = sessionManager;
    this._rooms = roomService;
    this._eventBus = eventBus;
    this._storage = storage;
    this._maxMatches = Math.max(1, Number(maxMatches) || DEFAULT_MAX_GUEST_HISTORY);
    this._fetch = fetchImpl;

    this._memoryFallback = new Map(); // sessionId -> MatchRecord[]
    this._historyTokenBySession = new Map();

    // Respect anonymous guest session expiration policy
    this._eventBus?.subscribe(SESSION_EVENTS.SESSION_EXPIRED, ({ session } = {}) => {
      if (session?.sessionId) this._removeLocalKey(session.sessionId);
    });
    this._eventBus?.subscribe(SESSION_EVENTS.SESSION_CLEARED, ({ previousSession } = {}) => {
      if (previousSession?.sessionId) this._removeLocalKey(previousSession.sessionId);
    });
  }

  _getActiveSessionId() {
    return this._sessions?.getSession()?.sessionId || null;
  }

  _storageKey(sessionId) {
    return `${HISTORY_KEY_PREFIX}${sessionId}`;
  }

  _removeLocalKey(sessionId) {
    this._memoryFallback.delete(sessionId);
    this._historyTokenBySession.delete(sessionId);
    if (!this._storage) return;
    try {
      this._storage.removeItem(this._storageKey(sessionId));
    } catch {
      // Ignore storage failures
    }
  }

  _readLocal(sessionId) {
    if (!sessionId) return [];
    if (this._storage) {
      try {
        const raw = this._storage.getItem(this._storageKey(sessionId));
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {
        // Fallback to memory
      }
    }
    return structuredClone(this._memoryFallback.get(sessionId) || []);
  }

  _writeLocal(sessionId, records) {
    if (!sessionId) return;
    const trimmed = records
      .slice()
      .sort((a, b) => b.completedAt - a.completedAt)
      .slice(0, this._maxMatches);

    this._memoryFallback.set(sessionId, structuredClone(trimmed));
    if (this._storage) {
      try {
        this._storage.setItem(this._storageKey(sessionId), JSON.stringify(trimmed));
      } catch {
        // Ignore storage quota errors
      }
    }
  }

  /**
   * Saves a verified completed match summary for the active guest session.
   * Rejects incomplete/cancelled games, deduplicates by matchId, and enforces the 50-match cap.
   */
  recordCompletedMatch(rawSummary, { localSeatNumber = null, localOutcome = null, localPlacement = null } = {}) {
    const sessionId = this._getActiveSessionId();
    if (!sessionId) return { saved: false, reason: 'NO_SESSION' };

    const merged = {
      ...rawSummary,
      localSeatNumber: localSeatNumber ?? rawSummary?.localSeatNumber ?? null,
      localOutcome: localOutcome ?? rawSummary?.localOutcome ?? null,
      localPlacement: localPlacement ?? rawSummary?.localPlacement ?? null,
    };

    const clean = sanitizeMatchRecord(merged);
    if (!clean) return { saved: false, reason: 'NOT_COMPLETED' };

    const existing = this._readLocal(sessionId);
    if (existing.some((item) => item.matchId === clean.matchId)) {
      return { saved: false, reason: 'DUPLICATE', record: clean };
    }

    const updated = [clean, ...existing]
      .sort((a, b) => b.completedAt - a.completedAt)
      .slice(0, this._maxMatches);

    this._writeLocal(sessionId, updated);
    this._eventBus?.emit('history:updated', { count: updated.length });
    return { saved: true, record: clean };
  }

  /**
   * Syncs authoritative server-stored history for the active guest session (when backend is reachable).
   */
  async syncFromBackend() {
    const sessionId = this._getActiveSessionId();
    if (!sessionId || !this._fetch) return this.listMatches();

    const token = this._rooms?.getSessionToken?.() || this._historyTokenBySession.get(sessionId);
    if (!token) return this.listMatches();

    try {
      const res = await this._fetch(
        `${this._apiBaseUrl}/api/history?sessionId=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(token)}`
      );
      if (!res.ok) return this.listMatches();
      const data = await res.json();
      if (Array.isArray(data.matches)) {
        for (const rec of data.matches) {
          this.recordCompletedMatch(rec);
        }
      }
    } catch {
      // Offline / local preview gracefully falls back to local guest storage
    }

    return this.listMatches();
  }

  listMatches({ filter = 'all', sort = 'recent' } = {}) {
    const sessionId = this._getActiveSessionId();
    let list = this._readLocal(sessionId);

    if (filter === 'human') {
      list = list.filter((m) => m.aiCount === 0);
    } else if (filter === 'ai') {
      list = list.filter((m) => m.aiCount > 0);
    } else if (filter === 'wins') {
      list = list.filter((m) => m.localOutcome === 'WIN');
    } else if (filter === 'losses') {
      list = list.filter((m) => m.localOutcome === 'LOSS');
    }

    if (sort === 'oldest') {
      list.sort((a, b) => a.completedAt - b.completedAt);
    } else {
      list.sort((a, b) => b.completedAt - a.completedAt);
    }

    return list;
  }

  getMatchById(matchId) {
    const sessionId = this._getActiveSessionId();
    return this._readLocal(sessionId).find((m) => m.matchId === matchId) || null;
  }

  async clearHistory() {
    const sessionId = this._getActiveSessionId();
    if (!sessionId) return { cleared: false };
    this._removeLocalKey(sessionId);

    const token = this._rooms?.getSessionToken?.() || this._historyTokenBySession.get(sessionId);
    if (this._fetch && token) {
      try {
        await this._fetch(`${this._apiBaseUrl}/api/history/clear`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, token }),
        });
      } catch {
        // Ignore network failure after clearing local guest history
      }
    }

    this._eventBus?.emit('history:updated', { count: 0 });
    return { cleared: true };
  }
}
