/**
 * BIG TWO CLUB — Real-Time Room Communication Client (src/services/communication/chat-service.js)
 * Phase 7 Sections 5, 6, 7 & 10:
 * - Connects to `/api/rooms/:roomId/chat*` using existing guest session & room sessionToken.
 * - Supports text messages, predefined Quick Chat, original pixel-art Emotes, System notifications,
 *   client-side Mute Player, and lightweight Report Message.
 * - Deduplicates messages by `messageId` and cleans up SSE listeners on room exit.
 */

import { AppError, ERROR_CATEGORIES } from '../../core/error-handler.js';
import { readRawEnv } from '../../config/environment.js';

export const QUICK_CHAT_PRESETS = Object.freeze([
  { id: 'qc_gg', text: 'Good game!' },
  { id: 'qc_nice', text: 'Nice move!' },
  { id: 'qc_turn', text: 'Your turn!' },
  { id: 'qc_wp', text: 'Well played!' },
  { id: 'qc_gl', text: 'Good luck!' },
  { id: 'qc_thanks', text: 'Thanks!' },
  { id: 'qc_again', text: "Let's play again!" },
]);

export const PIXEL_EMOTE_PRESETS = Object.freeze([
  { id: 'crown', label: 'Crown', symbol: '♛', tone: 'gold' },
  { id: 'spade', label: 'Ace Spade', symbol: '♠', tone: 'purple' },
  { id: 'fire', label: 'Hot Hand', symbol: '✦', tone: 'gold' },
  { id: 'clap', label: 'Well Played', symbol: '★', tone: 'success' },
  { id: 'spark', label: 'Starless', symbol: '✧', tone: 'purple' },
  { id: 'sweat', label: 'Close Call', symbol: '!', tone: 'muted' },
]);

export function getEmotePreset(emoteId) {
  return PIXEL_EMOTE_PRESETS.find((e) => e.id === emoteId) || null;
}

export class ClientChatService {
  constructor({
    apiBaseUrl = null,
    sessionManager,
    roomService,
    sparkAdapter = null,
    eventBus = null,
    soundEffects = null,
    fetchImpl = typeof globalThis !== 'undefined' ? globalThis.fetch?.bind(globalThis) : null,
    eventSourceFactory = typeof globalThis !== 'undefined' && typeof globalThis.EventSource === 'function'
      ? (url) => new globalThis.EventSource(url)
      : null,
  } = {}) {
    const env = readRawEnv();
    this._explicitApiBaseUrl = apiBaseUrl !== null || Boolean(String(env.VITE_ROOM_API_URL || '').trim());
    this._apiBaseUrl = apiBaseUrl !== null ? apiBaseUrl : String(env.VITE_ROOM_API_URL || '').replace(/\/+$/, '');
    this._sessions = sessionManager;
    this._rooms = roomService;
    this._spark = sparkAdapter;
    this._eventBus = eventBus;
    this._sfx = soundEffects;
    this._fetch = fetchImpl;
    this._eventSourceFactory = eventSourceFactory;

    this._roomId = null;
    this._messages = [];
    this._seenMessageIds = new Set();
    this._mutedSessionIds = new Set();
    this._eventSource = null;
    this._sparkUnsub = null;
    this._connected = false;
  }

  _useSpark() {
    return Boolean(!this._explicitApiBaseUrl && this._spark?.isAvailable?.());
  }

  getRoomId() {
    return this._roomId;
  }

  getMessages() {
    return this._messages
      .filter((m) => m.messageType === 'system' || !this._mutedSessionIds.has(m.senderSessionId))
      .map((m) => structuredClone(m));
  }

  isMuted(sessionId) {
    return this._mutedSessionIds.has(sessionId);
  }

  toggleMutePlayer(sessionId) {
    if (!sessionId || sessionId === 'system') return false;
    if (this._mutedSessionIds.has(sessionId)) {
      this._mutedSessionIds.delete(sessionId);
    } else {
      this._mutedSessionIds.add(sessionId);
    }
    this._emitUpdated();
    return this._mutedSessionIds.has(sessionId);
  }

  _requireCredentials() {
    const session = this._sessions?.getSession();
    const sessionToken = this._rooms?.getSessionToken?.();
    const roomId = this._roomId || this._rooms?.getCurrentRoom?.()?.roomId;
    if (!roomId || !session?.sessionId || !sessionToken) {
      throw new AppError('Room chat requires an active room session.', {
        category: ERROR_CATEGORIES.SESSION,
        code: 'CHAT_NO_ROOM',
        userMessage: 'Join a room to use room chat.',
      });
    }
    return { roomId, sessionId: session.sessionId, sessionToken };
  }

  async connect(roomId) {
    if (!roomId) return [];
    if (this._roomId === roomId && this._connected) {
      return this.getMessages();
    }

    this.disconnect();
    this._roomId = roomId;
    this._messages = [];
    this._seenMessageIds.clear();

    if (this._useSpark()) {
      let initialLoaded = false;
      this._connected = true;
      this._sparkUnsub = this._spark.subscribeChat(roomId, (messages) => {
        for (const msg of messages) {
          this._pushMessage(msg, { silent: !initialLoaded });
        }
        initialLoaded = true;
        this._emitUpdated();
      });
      this._emitUpdated();
      return this.getMessages();
    }

    const { sessionId, sessionToken } = this._requireCredentials();
    if (this._fetch) {
      try {
        const res = await this._fetch(
          `${this._apiBaseUrl}/api/rooms/${encodeURIComponent(roomId)}/chat?sessionId=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(sessionToken)}`
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.messages)) {
            for (const msg of data.messages) this._pushMessage(msg, { silent: true });
          }
        }
      } catch {
        // Ignore initial fetch error; SSE will sync when online
      }
    }

    this._subscribeRealtime(roomId, sessionId, sessionToken);
    this._emitUpdated();
    return this.getMessages();
  }

  _pushMessage(msg, { silent = false } = {}) {
    if (!msg?.messageId || this._seenMessageIds.has(msg.messageId)) return false;
    this._seenMessageIds.add(msg.messageId);
    this._messages.push(msg);
    if (this._messages.length > 120) {
      this._messages.shift();
    }

    if (!silent && !this._mutedSessionIds.has(msg.senderSessionId)) {
      const mySession = this._sessions?.getSession()?.sessionId;
      if (msg.senderSessionId !== mySession) {
        this._sfx?.playChatPing?.();
      }
      this._eventBus?.emit('chat:message', structuredClone(msg));
    }
    return true;
  }

  _subscribeRealtime(roomId, sessionId, sessionToken) {
    this._closeStream();
    if (!this._eventSourceFactory) return;

    const url = `${this._apiBaseUrl}/api/rooms/${encodeURIComponent(roomId)}/chat/events?sessionId=${encodeURIComponent(sessionId)}&token=${encodeURIComponent(sessionToken)}`;
    const es = this._eventSourceFactory(url);

    es.addEventListener('chat_snapshot', (evt) => {
      try {
        const data = JSON.parse(evt.data);
        this._connected = true;
        if (Array.isArray(data?.messages)) {
          for (const m of data.messages) this._pushMessage(m, { silent: true });
          this._emitUpdated();
        }
      } catch {
        // Ignore malformed frame
      }
    });

    es.addEventListener('chat_message', (evt) => {
      try {
        const data = JSON.parse(evt.data);
        this._connected = true;
        if (data?.message && this._pushMessage(data.message)) {
          this._emitUpdated();
        }
      } catch {
        // Ignore malformed frame
      }
    });

    es.onerror = () => {
      this._connected = false;
    };

    this._eventSource = es;
    this._connected = true;
  }

  async _sendPayload(payload) {
    if (this._useSpark()) {
      const room = this._rooms?.getCurrentRoom?.();
      const seatNumber = this._rooms?.getSeatNumber?.() || 1;
      const playerName = room?.players?.[seatNumber]?.playerName || this._sessions?.getSession?.()?.playerName || 'Guest';
      const msg = await this._spark.sendChatMessage(this._roomId || room?.roomCode, {
        senderName: playerName,
        seatNumber,
        ...payload,
      });
      if (msg && this._pushMessage(msg, { silent: true })) {
        this._emitUpdated();
      }
      return msg;
    }

    if (!this._fetch) {
      throw new AppError('Fetch unavailable.', { category: ERROR_CATEGORIES.NETWORK, code: 'NO_FETCH' });
    }
    const { roomId, sessionId, sessionToken } = this._requireCredentials();

    let res;
    try {
      res = await this._fetch(`${this._apiBaseUrl}/api/rooms/${encodeURIComponent(roomId)}/chat/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, sessionToken, ...payload }),
      });
    } catch (err) {
      throw new AppError('Unable to reach chat server.', {
        category: ERROR_CATEGORIES.NETWORK,
        code: 'CHAT_NETWORK_ERROR',
        userMessage: 'Connection lost — message could not be sent.',
        cause: err,
      });
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data?.error?.message || 'Message rejected.';
      throw new AppError(msg, {
        category: ERROR_CATEGORIES.VALIDATION,
        code: data?.error?.code || 'CHAT_ERROR',
        userMessage: msg,
      });
    }

    if (data?.message && this._pushMessage(data.message, { silent: true })) {
      this._emitUpdated();
    }
    return data.message;
  }

  async sendText(content) {
    return this._sendPayload({ messageType: 'text', content });
  }

  async sendQuickChat(quickChatId) {
    return this._sendPayload({ messageType: 'quick_chat', quickChatId });
  }

  async sendEmote(emoteId) {
    return this._sendPayload({ messageType: 'emote', emoteId });
  }

  async reportMessage(messageId, reason = 'inappropriate') {
    if (this._useSpark()) {
      return { reported: true, localOnly: true };
    }
    if (!this._fetch) return { reported: false };
    const { roomId, sessionId, sessionToken } = this._requireCredentials();
    const res = await this._fetch(`${this._apiBaseUrl}/api/rooms/${encodeURIComponent(roomId)}/chat/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId, sessionToken, messageId, reason }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new AppError(data?.error?.message || 'Could not report message.', {
        category: ERROR_CATEGORIES.VALIDATION,
        code: data?.error?.code || 'REPORT_FAILED',
        userMessage: data?.error?.message || 'Could not report message.',
      });
    }
    return data;
  }

  _emitUpdated() {
    this._eventBus?.emit('chat:updated', {
      roomId: this._roomId,
      messages: this.getMessages(),
    });
  }

  _closeStream() {
    if (this._sparkUnsub) {
      try {
        this._sparkUnsub();
      } catch {
        // Ignore
      }
      this._sparkUnsub = null;
    }
    if (this._eventSource) {
      try {
        this._eventSource.close();
      } catch {
        // Ignore
      }
      this._eventSource = null;
    }
    this._connected = false;
  }

  disconnect() {
    this._closeStream();
    this._roomId = null;
    this._messages = [];
    this._seenMessageIds.clear();
    this._mutedSessionIds.clear();
  }
}
