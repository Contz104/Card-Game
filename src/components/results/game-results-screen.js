/**
 * BIG TWO CLUB — GameResultsScreen Component (src/components/results/game-results-screen.js)
 * Phase 7 Sections 1 & 2:
 * Complete post-match screen with WinnerDisplay, PlayerStandings, MatchSummary,
 * and reusable Play Again, Return to Lobby, Leave Room, Back to Main Menu, and Share Result actions.
 */

import { renderWinnerDisplay } from './winner-display.js';
import { renderPlayerStandings } from './player-standings.js';
import { renderMatchSummary } from './match-summary.js';
import { buildShareableMatchSummary } from '../../services/history/match-history-service.js';

export function renderGameResultsScreen({
  resultPayload,
  roomService,
  gameService,
  chatService,
  notifications,
  confirmationModal,
  onNavigate,
}) {
  const container = document.createElement('div');
  container.className = 'btc-stack page-enter';

  if (!resultPayload?.result) {
    container.innerHTML = `
      <section class="pixel-panel pixel-panel--gold btc-stack" style="text-align: center; align-items: center;">
        <span class="pixel-badge">No Completed Match</span>
        <h1 class="pixel-heading" style="margin: 0;">Match Results</h1>
        <p class="text-muted" style="margin: 0; max-width: 460px;">
          Finish a Malaysian Big Two match to view winner standings, match summary, and rematch options.
        </p>
        <div class="btc-row" style="justify-content: center;">
          <button type="button" class="pixel-btn pixel-btn--gold" data-route="history">View Match History</button>
          <button type="button" class="pixel-btn pixel-btn--ghost" data-route="home">Back to Main Menu</button>
        </div>
      </section>
    `;
    return container;
  }

  const { result, localSeatNumber, localOutcome, localPlacement } = resultPayload;
  const inRoom = roomService.isInRoom();
  const isHost = roomService.isCurrentUserHost();

  container.innerHTML = `
    ${renderWinnerDisplay({ result, localOutcome, localPlacement })}

    <div class="btc-grid btc-grid--2">
      ${renderPlayerStandings({
        standings: result.standings || [],
        localSeatNumber,
        standingRuleNote: result.standingRuleNote,
      })}
      ${renderMatchSummary({ result })}
    </div>

    <section class="pixel-panel btc-stack" aria-label="Post-Match Actions">
      <div class="btc-row" style="justify-content: space-between;">
        <h2 class="pixel-subheading text-gold" style="margin: 0;">Next Action</h2>
        <span id="res-action-status" class="pixel-mono text-muted" role="status" aria-live="polite">
          ${inRoom ? (isHost ? 'Host controls rematch for this room.' : 'Host can start a rematch or return to lobby.') : 'Guest session preserved.'}
        </span>
      </div>

      <div class="res-actions-grid">
        ${
          inRoom
            ? `<button type="button" id="res-btn-play-again" class="pixel-btn pixel-btn--gold pixel-btn--lg" ${isHost ? '' : 'disabled'}>
                 ${isHost ? '▶ Play Again (Rematch)' : 'Host Starts Rematch'}
               </button>
               <button type="button" id="res-btn-lobby" class="pixel-btn pixel-btn--purple pixel-btn--lg">
                 Return to Lobby
               </button>`
            : ''
        }
        <button type="button" id="res-btn-share" class="pixel-btn pixel-btn--ghost pixel-btn--lg">
          Share Result
        </button>
        <button type="button" id="res-btn-history" class="pixel-btn pixel-btn--ghost pixel-btn--lg" data-route="history">
          Match History
        </button>
        ${
          inRoom
            ? `<button type="button" id="res-btn-leave" class="pixel-btn pixel-btn--danger pixel-btn--lg">
                 Leave Room
               </button>`
            : ''
        }
        <button type="button" id="res-btn-home" class="pixel-btn pixel-btn--ghost pixel-btn--lg">
          Back to Main Menu
        </button>
      </div>
    </section>
  `;

  const statusEl = container.querySelector('#res-action-status');
  const setStatus = (msg) => {
    if (statusEl) statusEl.textContent = msg;
  };

  // PLAY AGAIN (Host Rematch)
  container.querySelector('#res-btn-play-again')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Starting Rematch...';
    setStatus('Initializing fresh deck & authoritative game state...');
    try {
      const res = await roomService.rematch();
      if (res?.gameId) {
        await gameService.loadGameState(res.gameId);
      }
      notifications.success('Rematch started!');
      onNavigate('game');
    } catch (err) {
      const msg = err.userMessage || err.message || 'Could not start rematch.';
      notifications.error(msg);
      setStatus(msg);
      btn.disabled = false;
      btn.textContent = '▶ Play Again (Rematch)';
    }
  });

  // RETURN TO LOBBY
  container.querySelector('#res-btn-lobby')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Returning...';
    setStatus('Resetting room back to lobby...');
    try {
      gameService.leaveGame();
      await roomService.returnToLobby();
      notifications.info('Returned to room lobby.');
      onNavigate('lobby');
    } catch (err) {
      const msg = err.userMessage || err.message || 'Unable to return to lobby.';
      notifications.error(msg);
      setStatus(msg);
      btn.disabled = false;
      btn.textContent = 'Return to Lobby';
    }
  });

  // SHARE RESULT (safe clipboard summary — zero private hands)
  container.querySelector('#res-btn-share')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const summaryText = buildShareableMatchSummary(result);
    try {
      await navigator.clipboard.writeText(summaryText);
      btn.textContent = '✓ Result Copied!';
      setStatus('Shareable match summary copied to clipboard.');
      notifications.success('Match result copied to clipboard!');
      setTimeout(() => {
        btn.textContent = 'Share Result';
      }, 2200);
    } catch {
      notifications.info(summaryText);
      setStatus('Clipboard unavailable — summary shown in notification.');
    }
  });

  // LEAVE ROOM
  container.querySelector('#res-btn-leave')?.addEventListener('click', () => {
    confirmationModal.open({
      badge: 'Leave Room',
      title: 'Leave Multiplayer Room?',
      message: 'Your seat in this room will be released and you will return to the Main Menu.',
      confirmLabel: 'Leave Room',
      cancelLabel: 'Stay',
      onConfirm: async () => {
        gameService.leaveGame();
        chatService?.disconnect?.();
        await roomService.leaveRoom();
        notifications.info('Left the room.');
        onNavigate('home');
      },
    });
  });

  // BACK TO MAIN MENU (preserves guest session)
  container.querySelector('#res-btn-home')?.addEventListener('click', async () => {
    gameService.leaveGame();
    if (roomService.isInRoom()) {
      chatService?.disconnect?.();
      await roomService.leaveRoom();
    }
    onNavigate('home');
  });

  return container;
}
