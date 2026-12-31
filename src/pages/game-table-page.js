/**
 * BIG TWO CLUB — Game Table Page Controller (src/pages/game-table-page.js)
 * Connects `GameService`, `RoomService`, `EventBus`, and `createGameTable` with clean
 * listener lifecycle management (returns `{ element, destroy }` to avoid duplicate handlers).
 */

import { createGameTable } from '../components/game-table/game-table.js';
import { createChatPanel } from '../components/communication/chat-panel.js';
import { escapeHtml } from '../utils/formatters.js';

export function renderGameTablePage({
  roomService,
  gameService,
  sessionManager = null,
  chatService = null,
  eventBus,
  assetManager,
  notifications,
  confirmationModal,
  onNavigate,
}) {
  const container = document.createElement('div');
  container.className = 'btc-stack';

  const room = roomService.getCurrentRoom();
  const gameId = gameService.getGameId() || room?.gameState?.gameId || null;
  const cleanups = [];

  if (!room || !gameId) {
    container.innerHTML = `
      <section class="pixel-panel pixel-panel--gold btc-stack" style="text-align: center; align-items: center;">
        <span class="pixel-badge">No Active Match</span>
        <h1 class="pixel-heading" style="margin: 0;">Game Table</h1>
        <p class="text-muted" style="margin: 0; max-width: 480px;">
          Create a room (and optionally add up to 3 AI opponents) or join a friend's room code to play Malaysian Big Two!
        </p>
        <div class="btc-row" style="justify-content: center;">
          <button type="button" class="pixel-btn pixel-btn--gold" data-open-modal="create-room">Create Room</button>
          <button type="button" class="pixel-btn" data-open-modal="join-room">Join Room</button>
          <button type="button" class="pixel-btn pixel-btn--ghost" data-route="home">Main Menu</button>
        </div>
      </section>
    `;
    return { element: container, destroy: () => {} };
  }

  let tableApi = null;

  const buildSnapshot = () => ({
    gameId: gameService.getGameId(),
    seatNumber: gameService.getSeatNumber(),
    publicState: gameService.getPublicState(),
    privateHand: gameService.getPrivateHand(),
    canPass: gameService.canPassNow(),
    isMyTurn: gameService.isMyTurn(),
    submitting: gameService.isSubmitting(),
    streamConnected: gameService.isStreamConnected(),
  });

  const handleLeave = (skipConfirm = false) => {
    const doLeave = async () => {
      gameService.leaveGame();
      await roomService.leaveRoom();
      notifications.info('Left the game table.');
      onNavigate('home');
    };

    if (skipConfirm || gameService.getPublicState()?.status === 'FINISHED') {
      doLeave();
      return;
    }

    confirmationModal.open({
      badge: 'Leave Match',
      title: 'Leave Active Game Table?',
      message: 'Leaving disconnects you from the table. Are you sure you want to return to the Main Menu?',
      confirmLabel: 'Leave Table',
      cancelLabel: 'Stay in Match',
      onConfirm: doLeave,
    });
  };

  const mountTable = () => {
    container.innerHTML = '';
    tableApi = createGameTable({
      roomCode: room.roomCode,
      initialSnapshot: buildSnapshot(),
      assetManager,
      onPlayCards: async (cardIds) => {
        try {
          await gameService.playCards(cardIds);
          tableApi?.clearSelection();
        } catch (err) {
          const msg = err.userMessage || err.message || 'Invalid move.';
          notifications.error(msg);
          tableApi?.setNotification({ type: 'error', message: msg });
        }
      },
      onPassTurn: async () => {
        try {
          await gameService.passTurn();
        } catch (err) {
          const msg = err.userMessage || err.message || 'Cannot pass right now.';
          notifications.error(msg);
          tableApi?.setNotification({ type: 'error', message: msg });
        }
      },
      onLeaveTable: handleLeave,
      onViewResults: () => onNavigate('results'),
    });
    cleanups.push(() => tableApi?.destroy?.());
    container.appendChild(tableApi.element);

    if (chatService) {
      const chatPanel = createChatPanel({
        chatService,
        sessionManager,
        eventBus,
        notifications,
        defaultCollapsed: true,
        title: 'Table Chat & Emotes',
      });
      cleanups.push(() => chatPanel.destroy());
      container.appendChild(chatPanel.element);
    }
  };

  if (gameService.getPublicState() && gameService.getGameId() === gameId) {
    mountTable();
  } else {
    container.innerHTML = `
      <section class="pixel-panel pixel-panel--gold btc-stack" style="text-align: center; align-items: center;">
        <span class="pixel-badge">Room ${escapeHtml(room.roomCode)}</span>
        <h1 class="pixel-heading" style="margin: 0;">Dealing Cards...</h1>
        <p class="pixel-mono text-muted" style="margin: 0;">Synchronizing authoritative Big Two table &amp; private hand...</p>
      </section>
    `;

    gameService
      .loadGameState(gameId)
      .then(() => {
        if (!tableApi) mountTable();
      })
      .catch((err) => {
        const msg = err.userMessage || err.message || 'Unable to load game table.';
        notifications.error(msg);
        container.innerHTML = `
          <section class="pixel-panel btc-stack" style="text-align: center; align-items: center;">
            <span class="pixel-badge">Sync Error</span>
            <p class="text-muted" style="margin: 0;">${escapeHtml(msg)}</p>
            <div class="btc-row" style="justify-content: center;">
              <button type="button" class="pixel-btn pixel-btn--gold" id="gt-btn-retry-sync">Retry Reconnect</button>
              <button type="button" class="pixel-btn pixel-btn--ghost" data-route="home">Main Menu</button>
            </div>
          </section>
        `;
        container.querySelector('#gt-btn-retry-sync')?.addEventListener('click', () => {
          gameService.reconnectGame(gameId).then(() => mountTable()).catch((e) => notifications.error(e.userMessage || e.message));
        });
      });
  }

  cleanups.push(
    eventBus.subscribe('game:updated', (snapshot) => {
      if (!snapshot?.publicState) return;
      if (!tableApi) {
        mountTable();
      } else {
        tableApi.update(snapshot);
      }
    })
  );

  cleanups.push(
    eventBus.subscribe('game:notification', (entry) => {
      if (tableApi && entry?.message) {
        tableApi.setNotification(entry);
      }
    })
  );

  return {
    element: container,
    destroy() {
      for (const off of cleanups) {
        try {
          off();
        } catch {
          // Ignore
        }
      }
    },
  };
}
