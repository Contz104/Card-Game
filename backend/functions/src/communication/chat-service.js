/**
 * BIG TWO CLUB — Authoritative In-Room Communication Service (chat-service.js)
 * Phase 7 Sections 5, 6, 7, 8 & 10:
 * - Room-scoped chat (lobby + active gameplay), predefined quick chat, pixel-art emotes,
 *   and trusted server-only system notifications.
 * - Strict room-membership & session-token verification via RoomManagerBackend.
 * - Anti-impersonation (sender name always derived from authoritative seat record;
 *   clients can NEVER submit `system` messages).
 * - Empty message rejection, length limits, HTML/control-char sanitization, sliding-window rate limiting,
 *   and lightweight message reporting (without allowing unauthorized deletion).
 */

import { generateId } from '../../../../src/utils/id-generator.js';

export const CHAT_MESSAGE_TYPES = Object.freeze({
  TEXT: 'text',
  QUICK_CHAT: 'quick_chat',
  EMOTE: 'emote',
  SYSTEM: 'system',
});

export const QUICK_CHAT_MESSAGES = Object.freeze([
  { id: 'qc_gg', text: 'Good game!' },
  { id: 'qc_nice', text: 'Nice move!' },
  { id: 'qc_turn', text: 'Your turn!' },
  { id: 'qc_wp', text: 'Well played!' },
  { id: 'qc_gl', text: 'Good luck!' },
  { id: 'qc_thanks', text: 'Thanks!' },
  { id: 'qc_again', text: "Let's play again!" },
]);

export const PIXEL_EMOTES = Object.freeze([
  { id: 'crown', label: 'Crown', symbol: '♛', tone: 'gold' },
  { id: 'spade', label: 'Ace Spade', symbol: '♠', tone: 'purple' },
  { id: 'fire', label: 'Hot Hand', symbol: '✦', tone: 'gold' },
  { id: 'clap', label: 'Well Played', symbol: '★', tone: 'success' },
  { id: 'spark', label: 'Starless', symbol: '✧', tone: 'purple' },
  { id: 'sweat', label: 'Close Call', symbol: '!', tone: 'muted' },
]);

const QUICK_CHAT_BY_ID = new Map(QUICK_CHAT_MESSAGES.map((item) => [item.id, item]));
const EMOTE_BY_ID = new Map(PIXEL_EMOTES.map((item) => [item.id, item]));

export class ChatServiceError extends Error {
  constructor(code, message, statusCode = 400) {
    super(message);
    this.name = 'ChatServiceError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

function stripUnsafeControlChars(str) {
  return String(str ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim();
}

export class RoomChatService {
  constructor({
    maxMessageLength = 160,
    maxMessagesPerRoom = 100,
    rateLimitMax = 5,
    rateLimitWindowMs = 5000,
    nowProvider = () => Date.now(),
  } = {}) {
    this._maxLength = maxMessageLength;
    this._maxMessagesPerRoom = maxMessagesPerRoom;
    this._rateLimitMax = rateLimitMax;
    this._rateLimitWindowMs = rateLimitWindowMs;
    this._now = nowProvider;

    this._messagesByRoom = new Map(); // roomId -> Message[]
    this._subscribers = new Map(); // roomId -> Set<listener>
    this._rateHistory = new Map(); // sessionId -> number[]
    this._reports = []; // lightweight server-side moderation log
  }

  _getRoomBucket(roomId) {
    if (!this._messagesByRoom.has(roomId)) {
      this._messagesByRoom.set(roomId, []);
    }
    return this._messagesByRoom.get(roomId);
  }

  _enforceRateLimit(sessionId) {
    const now = this._now();
    const list = (this._rateHistory.get(sessionId) || []).filter((ts) => now - ts < this._rateLimitWindowMs);
    if (list.length >= this._rateLimitMax) {
      throw new ChatServiceError(
        'RATE_LIMITED',
        'You are sending messages too quickly. Please wait a moment.',
        429
      );
    }
    list.push(now);
    this._rateHistory.set(sessionId, list);
  }

  _appendAndBroadcast(roomId, message) {
    const bucket = this._getRoomBucket(roomId);
    bucket.push(message);
    if (bucket.length > this._maxMessagesPerRoom) {
      bucket.shift();
    }

    const listeners = this._subscribers.get(roomId);
    if (listeners) {
      for (const fn of Array.from(listeners)) {
        try {
          fn(message);
        } catch {
          // Isolate subscriber errors
        }
      }
    }
    return message;
  }

  subscribeRoomChat(roomId, listener) {
    if (!this._subscribers.has(roomId)) {
      this._subscribers.set(roomId, new Set());
    }
    this._subscribers.get(roomId).add(listener);
    return () => {
      const set = this._subscribers.get(roomId);
      if (!set) return;
      set.delete(listener);
      if (set.size === 0) this._subscribers.delete(roomId);
    };
  }

  getRoomMessages(roomId) {
    return structuredClone(this._getRoomBucket(roomId));
  }

  /**
   * Trusted server-only system notification (cannot be invoked by client routes).
   */
  addSystemMessage(roomId, content, meta = {}) {
    const cleaned = stripUnsafeControlChars(content);
    if (!cleaned || !roomId) return null;

    const msg = {
      messageId: generateId('msg'),
      roomId,
      senderSessionId: 'system',
      senderSeat: null,
      senderName: 'SYSTEM',
      senderType: 'system',
      messageType: CHAT_MESSAGE_TYPES.SYSTEM,
      messageContent: cleaned,
      emoteId: null,
      quickChatId: null,
      timestamp: this._now(),
      meta,
    };
    return this._appendAndBroadcast(roomId, msg);
  }

  /**
   * Sends a validated message from an already-authenticated room member (`member` comes from RoomManagerBackend).
   */
  sendMemberMessage({ roomId, member, messageType = CHAT_MESSAGE_TYPES.TEXT, content = '', quickChatId = null, emoteId = null }) {
    if (!member || !member.sessionId || !member.playerName) {
      throw new ChatServiceError('UNAUTHORIZED_MEMBER', 'Valid room membership is required.', 403);
    }

    // Strict anti-impersonation: clients can NEVER submit system messages
    if (messageType === CHAT_MESSAGE_TYPES.SYSTEM) {
      throw new ChatServiceError('SYSTEM_MESSAGE_FORBIDDEN', 'System notifications can only be generated by the server.', 403);
    }

    this._enforceRateLimit(member.sessionId);

    let finalType;
    let finalContent;
    let resolvedQuickId = null;
    let resolvedEmoteId = null;

    if (messageType === CHAT_MESSAGE_TYPES.QUICK_CHAT) {
      const qc = QUICK_CHAT_BY_ID.get(String(quickChatId || ''));
      if (!qc) {
        throw new ChatServiceError('INVALID_QUICK_CHAT', 'Selected quick chat message is not allowed.', 400);
      }
      finalType = CHAT_MESSAGE_TYPES.QUICK_CHAT;
      finalContent = qc.text;
      resolvedQuickId = qc.id;
    } else if (messageType === CHAT_MESSAGE_TYPES.EMOTE) {
      const em = EMOTE_BY_ID.get(String(emoteId || ''));
      if (!em) {
        throw new ChatServiceError('INVALID_EMOTE', 'Selected emote is not available.', 400);
      }
      finalType = CHAT_MESSAGE_TYPES.EMOTE;
      finalContent = em.label;
      resolvedEmoteId = em.id;
    } else if (messageType === CHAT_MESSAGE_TYPES.TEXT) {
      const cleaned = stripUnsafeControlChars(content);
      if (!cleaned) {
        throw new ChatServiceError('EMPTY_MESSAGE', 'Message cannot be empty.', 400);
      }
      if (cleaned.length > this._maxLength) {
        throw new ChatServiceError(
          'MESSAGE_TOO_LONG',
          `Message must be ${this._maxLength} characters or fewer.`,
          400
        );
      }
      finalType = CHAT_MESSAGE_TYPES.TEXT;
      finalContent = cleaned;
    } else {
      throw new ChatServiceError('INVALID_MESSAGE_TYPE', 'Unsupported chat message type.', 400);
    }

    const msg = {
      messageId: generateId('msg'),
      roomId,
      senderSessionId: member.sessionId,
      senderSeat: member.seatNumber,
      senderName: member.playerName, // Authoritative name from backend seat (anti-impersonation)
      senderType: member.isAI ? 'ai' : 'human',
      messageType: finalType,
      messageContent: finalContent,
      emoteId: resolvedEmoteId,
      quickChatId: resolvedQuickId,
      timestamp: this._now(),
    };

    return this._appendAndBroadcast(roomId, msg);
  }

  /**
   * Records a lightweight report against an existing room message (does not delete message without authority).
   */
  reportMessage({ roomId, reporterSessionId, messageId, reason = 'inappropriate' }) {
    const bucket = this._getRoomBucket(roomId);
    const target = bucket.find((m) => m.messageId === messageId);
    if (!target) {
      throw new ChatServiceError('MESSAGE_NOT_FOUND', 'Message not found in this room.', 404);
    }
    if (target.messageType === CHAT_MESSAGE_TYPES.SYSTEM) {
      throw new ChatServiceError('CANNOT_REPORT_SYSTEM', 'System notifications cannot be reported.', 400);
    }

    const report = {
      reportId: generateId('rep'),
      roomId,
      messageId,
      reporterSessionId,
      targetSessionId: target.senderSessionId,
      reason: stripUnsafeControlChars(reason).slice(0, 80) || 'inappropriate',
      timestamp: this._now(),
    };
    this._reports.push(report);
    return { reported: true, reportId: report.reportId };
  }

  getReports() {
    return structuredClone(this._reports);
  }

  clearRoom(roomId) {
    this._messagesByRoom.delete(roomId);
  }

  exportRoomMessagesSnapshot(roomId) {
    const out = {};
    for (const msg of this._getRoomBucket(roomId)) {
      out[msg.messageId] = {
        senderSessionId: msg.senderSessionId,
        senderName: msg.senderName,
        messageType: msg.messageType,
        messageContent: msg.messageContent,
        emoteId: msg.emoteId,
        timestamp: msg.timestamp,
      };
    }
    return out;
  }
}
