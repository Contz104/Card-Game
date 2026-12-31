/**
 * BIG TWO CLUB — Real-Time 4-Seat Multiplayer Lobby Page (lobby-page.js)
 * Phase 4 Sections 4, 5, 6, 12, 14:
 * - Desktop: 4 player seats arranged around central Room Info Hub.
 * - Mobile: Compact Room Code + 4 seats grid + touch-friendly Ready / Host controls.
 * - Empty seats show "WAITING FOR PLAYER...".
 * - System notifications log (joined, left, disconnected, reconnected, host changed, game starting).
 */

import { escapeHtml, formatIsoTime } from '../utils/formatters.js';
import { createChatPanel } from '../components/communication/chat-panel.js';

function renderSeatCard({ seatNumber, player, isHost, isSelf, viewerIsHost, assetManager }) {
  const iconUrl = assetManager.getUrl(`seat${seatNumber}`);

  if (!player) {
    return `
      <article class="seat-card seat-card--empty seat-pos-${seatNumber}" aria-label="Player Seat ${seatNumber} empty">
        <div class="seat-card__top">
          <span class="pixel-badge pixel-badge--muted">Seat ${seatNumber}</span>
          <span class="pixel-mono text-muted">Open</span>
        </div>
        <div class="seat-card__empty-body">
          <span class="pixel-mono text-muted">WAITING FOR PLAYER...</span>
        </div>
      </article>
    `;
  }

  const isAI = Boolean(player.isAI);
  const isOnline = isAI || player.connectionStatus === 'online';
  const connLabel = isAI ? 'AI Ready' : isOnline ? 'Online' : 'Disconnected';
  const connClass = isOnline ? 'guest-status__dot--ok' : 'guest-status__dot--error';

  return `
    <article
      class="seat-card seat-pos-${seatNumber} ${player.ready ? 'seat-card--ready' : ''} ${isSelf ? 'seat-card--self' : ''} ${isAI ? 'seat-card--ai' : ''}"
      aria-label="Player Seat ${seatNumber}: ${escapeHtml(player.playerName)}"
    >
      <div class="seat-card__top">
        <span class="pixel-badge ${isHost ? '' : 'pixel-badge--purple'}">
          ${isHost ? '★ HOST' : isAI ? `AI · ${escapeHtml(player.aiDifficulty || 'NORMAL')}` : `Seat ${seatNumber}`}
        </span>
        <span class="seat-card__conn">
          <span class="guest-status__dot ${connClass}" aria-hidden="true"></span>
          <span class="pixel-mono">${escapeHtml(connLabel)}</span>
        </span>
      </div>

      <div class="seat-card__identity">
        <img src="${iconUrl}" alt="" aria-hidden="true" class="seat-card__icon pixel-art" width="44" height="44" />
        <div style="min-width: 0;">
          <strong class="seat-card__name">${escapeHtml(player.playerName)}</strong>
          <span class="pixel-mono text-muted" style="display: block;">
            ${isAI ? `Seat ${seatNumber} · Bot (${escapeHtml(player.aiPersonality || 'Shadow')})` : `Player ${seatNumber}${isSelf ? ' (You)' : ''}`}
          </span>
        </div>
      </div>

      <div class="seat-card__footer">
        <span class="pixel-badge ${player.ready ? 'pixel-badge--success' : 'pixel-badge--muted'}">
          ${player.ready ? '✓ READY' : 'NOT READY'}
        </span>
        ${
          viewerIsHost && isAI
            ? `<button type="button" class="pixel-btn pixel-btn--ghost seat-card__mini-btn" data-remove-ai="${seatNumber}">Remove AI</button>`
            : viewerIsHost && !isSelf && !isAI && isOnline
              ? `<button type="button" class="pixel-btn pixel-btn--ghost seat-card__mini-btn" data-transfer-host="${seatNumber}">Make Host</button>`
              : ''
        }
      </div>
    </article>
  `;
}

export function renderLobbyPage({
  roomService,
  sessionManager,
  chatService = null,
  eventBus = null,
  assetManager,
  notifications,
  confirmationModal,
  onNavigate,
}) {
  const room = roomService.getCurrentRoom();
  const session = sessionManager.getSession();

  const container = document.createElement('div');
  container.className = 'btc-stack page-enter';

  if (!room) {
    container.innerHTML = `
      <section class="pixel-panel pixel-panel--gold btc-stack" style="text-align: center; align-items: center;">
        <span class="pixel-badge">No Active Room</span>
        <h1 class="pixel-heading" style="margin: 0;">Multiplayer Lobby</h1>
        <p class="text-muted" style="margin: 0; max-width: 460px;">
          Create a new Malaysian Big Two room or join an existing room using a 6-character room code.
        </p>
        <div class="btc-row" style="justify-content: center;">
          <button type="button" class="pixel-btn pixel-btn--gold" data-open-modal="create-room">Create Room</button>
          <button type="button" class="pixel-btn" data-open-modal="join-room">Join Room</button>
          <button type="button" class="pixel-btn pixel-btn--ghost" data-route="home">Main Menu</button>
        </div>
      </section>
    `;
    return container;
  }

  const selfSeat = roomService.getSeatNumber();
  const selfPlayer = selfSeat ? room.players[selfSeat] : null;
  const isHost = roomService.isCurrentUserHost();
  const canStart = roomService.canHostStartGame();
  const hostPlayer = [1, 2, 3, 4].map((s) => room.players[s]).find((p) => p?.sessionId === room.hostSessionId);
  const readyCount = [1, 2, 3, 4].map((s) => room.players[s]).filter((p) => p?.ready).length;
  const aiCount = [1, 2, 3, 4].map((s) => room.players[s]).filter((p) => p?.isAI).length;
  const openSeats = 4 - room.playerCount;
  const events = (room.events || []).slice(-6).reverse();

  container.innerHTML = `
    <header class="page-header">
      <div>
        <div class="btc-row" style="gap: 8px; margin-bottom: 6px;">
          <span class="pixel-badge">Malaysian Big Two (Dai Di)</span>
          <span class="pixel-badge pixel-badge--purple">${escapeHtml(room.visibility)} Room</span>
          ${room.hasPasscode ? '<span class="pixel-badge">Passcode Protected</span>' : ''}
        </div>
        <h1 class="pixel-heading" style="margin: 0;">Multiplayer Lobby</h1>
      </div>
      <div class="btc-row">
        <button type="button" class="pixel-btn pixel-btn--ghost" id="btn-leave-room">Leave Room</button>
        ${isHost ? '<button type="button" class="pixel-btn pixel-btn--danger" id="btn-close-room">Close Room</button>' : ''}
      </div>
    </header>

    <!-- Desktop 4-Seat Stage around Central Room Hub / Mobile Compact Grid -->
    <section class="lobby-stage" aria-label="Four-Player Lobby Table">
      ${renderSeatCard({
        seatNumber: 1,
        player: room.players[1],
        isHost: room.players[1]?.sessionId === room.hostSessionId,
        isSelf: room.players[1]?.sessionId === session?.sessionId,
        viewerIsHost: isHost,
        assetManager,
      })}

      ${renderSeatCard({
        seatNumber: 2,
        player: room.players[2],
        isHost: room.players[2]?.sessionId === room.hostSessionId,
        isSelf: room.players[2]?.sessionId === session?.sessionId,
        viewerIsHost: isHost,
        assetManager,
      })}

      <!-- Central Room Information Hub -->
      <div class="lobby-hub pixel-panel pixel-panel--gold">
        <span class="pixel-mono text-muted">SHAREABLE ROOM CODE</span>
        <div class="lobby-code" id="lobby-room-code" aria-label="Room Code ${escapeHtml(room.roomCode)}">${escapeHtml(room.roomCode)}</div>
        <div class="btc-row" style="justify-content: center; gap: 8px;">
          <button type="button" class="pixel-btn pixel-btn--gold" id="btn-copy-code">Copy Code</button>
          <button type="button" class="pixel-btn pixel-btn--ghost" id="btn-share-code">Share</button>
        </div>

        <div class="lobby-meta-grid">
          <div class="lobby-meta-item">
            <span class="pixel-mono text-muted">Status</span>
            <strong class="text-gold">${escapeHtml(room.status.toUpperCase())}</strong>
          </div>
          <div class="lobby-meta-item">
            <span class="pixel-mono text-muted">Players</span>
            <strong>${room.playerCount} / ${room.maxPlayers}</strong>
          </div>
          <div class="lobby-meta-item">
            <span class="pixel-mono text-muted">Ready</span>
            <strong>${readyCount} / ${room.maxPlayers}</strong>
          </div>
          <div class="lobby-meta-item">
            <span class="pixel-mono text-muted">Host</span>
            <strong>${escapeHtml(hostPlayer?.playerName || '—')}</strong>
          </div>
        </div>

        <div class="lobby-actions">
          ${
            isHost && openSeats > 0 && aiCount < 3
              ? `<div class="lobby-ai-controls">
                   <label class="pixel-mono text-muted" for="select-ai-difficulty">AI Difficulty</label>
                   <div class="btc-row" style="gap: 6px; width: 100%;">
                     <select id="select-ai-difficulty" class="pixel-select" style="flex: 1; min-width: 110px;">
                       <option value="EASY">Easy AI</option>
                       <option value="NORMAL" selected>Normal AI</option>
                       <option value="HARD">Hard AI</option>
                     </select>
                     <button type="button" id="btn-add-ai" class="pixel-btn pixel-btn--purple">+ Add AI</button>
                   </div>
                 </div>`
              : ''
          }
          <button
            type="button"
            id="btn-toggle-ready"
            class="pixel-btn ${selfPlayer?.ready ? 'pixel-btn--ghost' : 'pixel-btn--gold'} pixel-btn--lg"
            style="width: 100%;"
          >
            ${selfPlayer?.ready ? 'Cancel Ready' : 'Mark Ready'}
          </button>

          ${
            isHost
              ? `<button
                   type="button"
                   id="btn-start-game"
                   class="pixel-btn pixel-btn--gold pixel-btn--lg"
                   style="width: 100%;"
                   ${canStart ? '' : 'disabled'}
                 >
                   ${canStart ? '▶ Start Game' : `Waiting (${readyCount}/4 Ready)`}
                 </button>`
              : `<span class="pixel-mono text-muted" style="text-align: center;">Waiting for host (${escapeHtml(hostPlayer?.playerName || 'Host')}) to start...</span>`
          }
        </div>
      </div>

      ${renderSeatCard({
        seatNumber: 3,
        player: room.players[3],
        isHost: room.players[3]?.sessionId === room.hostSessionId,
        isSelf: room.players[3]?.sessionId === session?.sessionId,
        viewerIsHost: isHost,
        assetManager,
      })}

      ${renderSeatCard({
        seatNumber: 4,
        player: room.players[4],
        isHost: room.players[4]?.sessionId === room.hostSessionId,
        isSelf: room.players[4]?.sessionId === session?.sessionId,
        viewerIsHost: isHost,
        assetManager,
      })}
    </section>

    <!-- System Notifications Feed (Section 12) -->
    <section class="pixel-panel btc-stack" aria-label="Lobby Activity Log">
      <div class="btc-row" style="justify-content: space-between;">
        <h2 class="pixel-subheading text-gold" style="margin: 0;">Lobby Activity</h2>
        <span class="pixel-mono text-muted">System Notifications · Real-Time</span>
      </div>
      <ul class="spec-list">
        ${events
          .map(
            (ev) => `
              <li class="spec-list__item">
                <span>${escapeHtml(ev.message)}</span>
                <span class="pixel-mono text-muted">${escapeHtml(formatIsoTime(ev.timestamp))}</span>
              </li>
            `
          )
          .join('')}
      </ul>
    </section>

    <div id="lobby-chat-mount"></div>
  `;

  let chatPanelApi = null;
  if (chatService) {
    const chatMount = container.querySelector('#lobby-chat-mount');
    if (chatMount) {
      chatPanelApi = createChatPanel({
        chatService,
        sessionManager,
        eventBus,
        notifications,
        defaultCollapsed: false,
        title: 'Room Chat & Quick Emotes',
      });
      chatMount.appendChild(chatPanelApi.element);
    }
  }

  // Copy room code
  container.querySelector('#btn-copy-code')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(room.roomCode);
      notifications.success(`Room code ${room.roomCode} copied to clipboard!`);
    } catch {
      notifications.info(`Room code: ${room.roomCode}`);
    }
  });

  // Share room code (Web Share API with clipboard fallback)
  container.querySelector('#btn-share-code')?.addEventListener('click', async () => {
    const shareText = `Join my Malaysian Big Two room on BIG TWO CLUB! Room Code: ${room.roomCode}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'BIG TWO CLUB Room Invite', text: shareText, url: window.location.href });
        return;
      } catch {
        // User cancelled or fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      notifications.success('Invite message copied to clipboard!');
    } catch {
      notifications.info(shareText);
    }
  });

  // Add AI Player (Host only)
  container.querySelector('#btn-add-ai')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const difficulty = container.querySelector('#select-ai-difficulty')?.value || 'NORMAL';
    btn.disabled = true;
    try {
      await roomService.addAIPlayer({ difficulty });
    } catch (err) {
      notifications.error(err.userMessage || err.message);
      btn.disabled = false;
    }
  });

  // Remove AI Player (Host only)
  container.querySelectorAll('[data-remove-ai]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const seat = Number(btn.getAttribute('data-remove-ai'));
      btn.disabled = true;
      try {
        await roomService.removeAIPlayer(seat);
      } catch (err) {
        notifications.error(err.userMessage || err.message);
        btn.disabled = false;
      }
    });
  });

  // Toggle Ready
  container.querySelector('#btn-toggle-ready')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await roomService.setReady(!selfPlayer?.ready);
    } catch (err) {
      notifications.error(err.userMessage || err.message);
      btn.disabled = false;
    }
  });

  // Start Game (Host only)
  container.querySelector('#btn-start-game')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    try {
      await roomService.startGame();
      notifications.success('Match starting!');
    } catch (err) {
      notifications.error(err.userMessage || err.message);
      btn.disabled = false;
    }
  });

  // Transfer Host
  container.querySelectorAll('[data-transfer-host]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetSeat = Number(btn.getAttribute('data-transfer-host'));
      const targetName = room.players[targetSeat]?.playerName || `Seat ${targetSeat}`;
      confirmationModal.open({
        badge: 'Host Action',
        title: `Transfer Host to ${targetName}?`,
        message: `${targetName} will become the new room host and gain Start Game / Close Room permissions.`,
        confirmLabel: 'Transfer Host',
        cancelLabel: 'Cancel',
        onConfirm: async () => {
          try {
            await roomService.transferHost(targetSeat);
            notifications.info(`Transferred host ownership to ${targetName}.`);
          } catch (err) {
            notifications.error(err.userMessage || err.message);
          }
        },
      });
    });
  });

  // Leave Room
  container.querySelector('#btn-leave-room')?.addEventListener('click', () => {
    confirmationModal.open({
      badge: 'Leave Lobby',
      title: 'Leave This Room?',
      message: 'Your seat will be released and remaining players will need to ready up again.',
      confirmLabel: 'Leave Room',
      cancelLabel: 'Stay',
      onConfirm: async () => {
        await roomService.leaveRoom();
        notifications.info('You left the room.');
        onNavigate('home');
      },
    });
  });

  // Close Room (Host only)
  container.querySelector('#btn-close-room')?.addEventListener('click', () => {
    confirmationModal.open({
      badge: 'Host Action',
      title: 'Close Room for All Players?',
      message: 'This will immediately close the room and release the room code.',
      confirmLabel: 'Close Room',
      cancelLabel: 'Cancel',
      onConfirm: async () => {
        try {
          await roomService.closeRoom();
          notifications.warning('Room closed.');
          onNavigate('home');
        } catch (err) {
          notifications.error(err.userMessage || err.message);
        }
      },
    });
  });

  container.destroy = () => {
    chatPanelApi?.destroy?.();
  };

  return container;
}
