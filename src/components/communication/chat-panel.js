/**
 * BIG TWO CLUB — Reusable Room ChatPanel Component (src/components/communication/chat-panel.js)
 * Works seamlessly in BOTH the Lobby and Game Table!
 * Collapsible by default on compact/in-game mode so it never obstructs gameplay on mobile devices.
 */

import { renderChatMessage } from './chat-message.js';
import { renderQuickChatPanel } from './quick-chat-panel.js';
import { renderEmotePicker } from './emote-picker.js';
import { renderChatInput } from './chat-input.js';

export function createChatPanel({
  chatService,
  sessionManager,
  eventBus,
  notifications,
  defaultCollapsed = false,
  title = 'Room Chat',
} = {}) {
  let collapsed = Boolean(defaultCollapsed);
  let activeTab = 'quick'; // 'quick' | 'emotes'
  let unreadCount = 0;

  const root = document.createElement('section');
  root.className = 'chat-panel pixel-panel';
  root.setAttribute('aria-label', title);

  const renderMessagesList = () => {
    const listEl = root.querySelector('#chat-messages-list');
    if (!listEl) return;
    const messages = chatService.getMessages();
    const mySid = sessionManager?.getSession?.()?.sessionId || null;

    if (messages.length === 0) {
      listEl.innerHTML = `<li class="chat-msg chat-msg--empty pixel-mono text-muted">No messages yet. Say hello or send a quick emote!</li>`;
    } else {
      listEl.innerHTML = messages.map((m) => renderChatMessage({ message: m, currentSessionId: mySid })).join('');
      listEl.scrollTop = listEl.scrollHeight;
    }

    const badge = root.querySelector('#chat-unread-badge');
    if (badge) {
      badge.textContent = unreadCount > 0 ? `${unreadCount} new` : '';
      badge.hidden = unreadCount === 0;
    }
  };

  const renderShell = () => {
    root.classList.toggle('chat-panel--collapsed', collapsed);
    root.innerHTML = `
      <div class="chat-panel__header">
        <div class="btc-row" style="gap: 8px;">
          <strong class="pixel-subheading text-gold" style="margin: 0; font-size: 0.84rem;">${title}</strong>
          <span id="chat-unread-badge" class="pixel-badge pixel-badge--purple" ${unreadCount > 0 ? '' : 'hidden'}>${unreadCount} new</span>
        </div>
        <div class="btc-row" style="gap: 6px;">
          <button type="button" class="pixel-btn pixel-btn--ghost seat-card__mini-btn" id="chat-toggle-btn" aria-expanded="${!collapsed}">
            ${collapsed ? 'Open Chat' : 'Hide'}
          </button>
        </div>
      </div>

      <div class="chat-panel__body" ${collapsed ? 'hidden' : ''}>
        <ul class="chat-feed" id="chat-messages-list" aria-live="polite"></ul>

        <div class="chat-tools">
          <div class="btc-row" style="gap: 6px;">
            <button type="button" class="chat-tab-btn ${activeTab === 'quick' ? 'is-active' : ''}" data-chat-tab="quick">Quick Chat</button>
            <button type="button" class="chat-tab-btn ${activeTab === 'emotes' ? 'is-active' : ''}" data-chat-tab="emotes">Emotes</button>
          </div>
          <div id="chat-tab-slot">
            ${activeTab === 'quick' ? renderQuickChatPanel() : renderEmotePicker()}
          </div>
        </div>

        ${renderChatInput()}
        <span id="chat-error-inline" class="pixel-mono gt-preview--invalid" role="alert" style="font-size: 0.72rem;" hidden></span>
      </div>
    `;

    const showInlineError = (msg) => {
      const el = root.querySelector('#chat-error-inline');
      if (!el) return;
      el.textContent = msg;
      el.hidden = !msg;
    };

    root.querySelector('#chat-toggle-btn')?.addEventListener('click', () => {
      collapsed = !collapsed;
      if (!collapsed) unreadCount = 0;
      renderShell();
    });

    root.querySelectorAll('[data-chat-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-chat-tab');
        renderShell();
      });
    });

    root.querySelectorAll('[data-quick-chat]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        showInlineError('');
        try {
          await chatService.sendQuickChat(btn.getAttribute('data-quick-chat'));
        } catch (err) {
          showInlineError(err.userMessage || err.message);
        }
      });
    });

    root.querySelectorAll('[data-send-emote]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        showInlineError('');
        try {
          await chatService.sendEmote(btn.getAttribute('data-send-emote'));
        } catch (err) {
          showInlineError(err.userMessage || err.message);
        }
      });
    });

    root.querySelector('#chat-send-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      showInlineError('');
      const input = root.querySelector('#chat-text-input');
      const val = input?.value?.trim() || '';
      if (!val) {
        showInlineError('Enter a message first.');
        return;
      }
      try {
        await chatService.sendText(val);
        if (input) input.value = '';
      } catch (err) {
        showInlineError(err.userMessage || err.message);
      }
    });

    root.querySelector('#chat-messages-list')?.addEventListener('click', async (e) => {
      const muteBtn = e.target.closest('[data-mute-sender]');
      if (muteBtn) {
        const sid = muteBtn.getAttribute('data-mute-sender');
        chatService.toggleMutePlayer(sid);
        notifications?.info('Player muted locally for this room.');
        renderMessagesList();
        return;
      }
      const repBtn = e.target.closest('[data-report-msg]');
      if (repBtn) {
        const mid = repBtn.getAttribute('data-report-msg');
        try {
          await chatService.reportMessage(mid);
          notifications?.info('Message flagged for room moderation log.');
        } catch (err) {
          notifications?.error(err.userMessage || err.message);
        }
      }
    });

    if (!collapsed) {
      renderMessagesList();
    }
  };

  renderShell();

  const offUpdated = eventBus?.subscribe('chat:updated', () => {
    if (!collapsed) renderMessagesList();
  });

  const offMessage = eventBus?.subscribe('chat:message', () => {
    if (collapsed) {
      unreadCount += 1;
      const badge = root.querySelector('#chat-unread-badge');
      if (badge) {
        badge.textContent = `${unreadCount} new`;
        badge.hidden = false;
      }
    }
  });

  return {
    element: root,
    destroy() {
      offUpdated?.();
      offMessage?.();
    },
  };
}
