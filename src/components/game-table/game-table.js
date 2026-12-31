/**
 * BIG TWO CLUB — Complete Pixel-Art GameTable Component (src/components/game-table/game-table.js)
 * Phase 6 Sections 1, 2, 4, 6, 8, 9, 12 & 13:
 * - Seats the local player at Bottom and maps the 3 opponents clockwise to Left, Top, Right.
 * - Keeps the local PlayerHand mounted across real-time updates so card selection is never lost.
 * - Disables gameplay controls immediately upon GAME_STATES.FINISHED and shows the Phase 7
 *   results transition handoff panel (without building the full Phase 7 results/history screen).
 */

import { GAME_STATES } from '../../game-modes/big-two/engine/game-state-manager.js';
import { escapeHtml } from '../../utils/formatters.js';
import { renderGameHeader } from './game-header.js';
import { renderGameStatusPanel } from './game-status-panel.js';
import { renderGameNotification } from './game-notification.js';
import { renderPlayerSeat } from './player-seat.js';
import { renderCardPlayArea } from './card-play-area.js';
import { renderGameActionPanel } from './game-action-panel.js';
import { createPlayerHandPanel } from './player-hand.js';

function getRelativeSeats(localSeat) {
  const base = [1, 2, 3, 4].includes(Number(localSeat)) ? Number(localSeat) : 1;
  const seatAt = (offset) => ((base - 1 + offset) % 4) + 1;
  return {
    bottom: seatAt(0),
    left: seatAt(1),
    top: seatAt(2),
    right: seatAt(3),
  };
}

function renderFinishTransitionPanel({ publicState }) {
  if (!publicState || publicState.status !== GAME_STATES.FINISHED) return '';
  const winner = publicState.winner;
  const standings = publicState.standings || [];

  return `
    <section class="gt-finish-overlay pixel-panel pixel-panel--gold" role="dialog" aria-label="Match Completed">
      <span class="pixel-badge pixel-badge--success">MATCH COMPLETE</span>
      <h2 class="pixel-heading text-gold" style="margin: 0;">
        ★ ${escapeHtml(winner?.playerName || 'Winner')} Wins! ★
      </h2>
      <p class="text-muted" style="margin: 0;">
        ${escapeHtml(winner?.playerName || 'The winner')} emptied all 13 cards first.
      </p>

      <ul class="spec-list" style="width: 100%; max-width: 420px;">
        ${standings
          .map(
            (s) => `
              <li class="spec-list__item">
                <span>#${s.rank} ${escapeHtml(s.playerName)}${s.isAI ? ' (AI)' : ''}</span>
                <span class="pixel-mono ${s.remainingCards === 0 ? 'text-gold' : 'text-muted'}">
                  ${s.remainingCards === 0 ? 'WINNER · 0 cards' : `${s.remainingCards} cards left`}
                </span>
              </li>
            `
          )
          .join('')}
      </ul>

      <div class="btc-row" style="justify-content: center;">
        <button type="button" class="pixel-btn pixel-btn--gold" id="gt-btn-view-results">View Full Results</button>
        <button type="button" class="pixel-btn pixel-btn--ghost" id="gt-btn-finish-home">Return to Main Menu</button>
      </div>
    </section>
  `;
}

export function createGameTable({
  roomCode = 'LIVE',
  initialSnapshot,
  assetManager = null,
  onPlayCards,
  onPassTurn,
  onLeaveTable,
  onViewResults,
} = {}) {
  let state = initialSnapshot;
  let latestNotification = null;

  const root = document.createElement('div');
  root.className = 'gt-root btc-stack page-enter';

  const headerSlot = document.createElement('div');
  const statusSlot = document.createElement('div');
  const bannerSlot = document.createElement('div');
  const boardSlot = document.createElement('div');
  boardSlot.className = 'gt-board-wrap';
  const finishSlot = document.createElement('div');
  const localArea = document.createElement('section');
  localArea.className = 'gt-local-area pixel-panel';
  localArea.setAttribute('aria-label', 'Your hand and controls');

  const localSeatSlot = document.createElement('div');
  const actionSlot = document.createElement('div');
  const handMount = document.createElement('div');

  localArea.appendChild(localSeatSlot);
  localArea.appendChild(actionSlot);
  localArea.appendChild(handMount);

  root.appendChild(headerSlot);
  root.appendChild(statusSlot);
  root.appendChild(bannerSlot);
  root.appendChild(finishSlot);
  root.appendChild(boardSlot);
  root.appendChild(localArea);

  const renderActionsOnly = () => {
    const pub = state?.publicState;
    const isFinished = pub?.status === GAME_STATES.FINISHED;
    actionSlot.innerHTML = renderGameActionPanel({
      selectedIds: handPanel.getSelectedIds(),
      isMyTurn: Boolean(state?.isMyTurn),
      canPass: Boolean(state?.canPass),
      submitting: Boolean(state?.submitting),
      isFinished,
    });

    actionSlot.querySelector('#gt-btn-play')?.addEventListener('click', () => {
      const selected = handPanel.getSelectedIds();
      if (selected.length > 0) {
        onPlayCards?.(selected);
      }
    });

    actionSlot.querySelector('#gt-btn-pass')?.addEventListener('click', () => {
      onPassTurn?.();
    });
  };

  const handPanel = createPlayerHandPanel({
    cards: state?.privateHand || [],
    assetManager,
    onSelectionChange: () => {
      renderActionsOnly();
    },
  });
  handMount.appendChild(handPanel.element);

  const renderAll = () => {
    const pub = state?.publicState;
    const localSeat = state?.seatNumber ?? 1;
    const seats = getRelativeSeats(localSeat);
    const findPlayer = (s) => pub?.players?.find((p) => p.seatNumber === s) || null;
    const passedSet = new Set(pub?.passStatus?.passedSeats || []);
    const leaderSeat = pub?.currentTrick?.leaderSeat || null;

    headerSlot.innerHTML = renderGameHeader({
      roomCode,
      publicState: pub,
      streamConnected: state?.streamConnected !== false,
    });
    headerSlot.querySelector('#gt-btn-leave')?.addEventListener('click', () => onLeaveTable?.());

    statusSlot.innerHTML = renderGameStatusPanel({ publicState: pub });
    bannerSlot.innerHTML = renderGameNotification({ notification: latestNotification });

    finishSlot.innerHTML = renderFinishTransitionPanel({ publicState: pub });
    finishSlot.querySelector('#gt-btn-view-results')?.addEventListener('click', () => onViewResults?.());
    finishSlot.querySelector('#gt-btn-finish-home')?.addEventListener('click', () => onLeaveTable?.(true));

    const oppTop = findPlayer(seats.top);
    const oppLeft = findPlayer(seats.left);
    const oppRight = findPlayer(seats.right);
    const localPlayer = findPlayer(seats.bottom);

    boardSlot.innerHTML = `
      <div class="gt-table-grid" role="region" aria-label="Malaysian Big Two 4-player game table">
        <div class="gt-zone gt-zone--top">
          ${renderPlayerSeat({
            player: oppTop,
            positionClass: 'gt-seat--top',
            isCurrentTurn: pub?.currentTurnSeat === seats.top && pub?.status === GAME_STATES.PLAYING,
            hasPassed: passedSet.has(seats.top),
            isLeader: leaderSeat === seats.top,
            isLocal: false,
            assetManager,
          })}
        </div>

        <div class="gt-zone gt-zone--left">
          ${renderPlayerSeat({
            player: oppLeft,
            positionClass: 'gt-seat--left',
            isCurrentTurn: pub?.currentTurnSeat === seats.left && pub?.status === GAME_STATES.PLAYING,
            hasPassed: passedSet.has(seats.left),
            isLeader: leaderSeat === seats.left,
            isLocal: false,
            assetManager,
          })}
        </div>

        <div class="gt-zone gt-zone--center">
          ${renderCardPlayArea({
            publicState: pub,
            localSeatNumber: localSeat,
            assetManager,
          })}
        </div>

        <div class="gt-zone gt-zone--right">
          ${renderPlayerSeat({
            player: oppRight,
            positionClass: 'gt-seat--right',
            isCurrentTurn: pub?.currentTurnSeat === seats.right && pub?.status === GAME_STATES.PLAYING,
            hasPassed: passedSet.has(seats.right),
            isLeader: leaderSeat === seats.right,
            isLocal: false,
            assetManager,
          })}
        </div>
      </div>
    `;

    localSeatSlot.innerHTML = renderPlayerSeat({
      player: localPlayer,
      positionClass: 'gt-seat--local',
      isCurrentTurn: pub?.currentTurnSeat === seats.bottom && pub?.status === GAME_STATES.PLAYING,
      hasPassed: passedSet.has(seats.bottom),
      isLeader: leaderSeat === seats.bottom,
      isLocal: true,
      assetManager,
    });

    handPanel.syncCards(state?.privateHand || []);
    renderActionsOnly();
  };

  renderAll();

  // Keyboard accessibility shortcuts (ignored while typing inside form inputs)
  const onKeyDown = (event) => {
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (state?.publicState?.status === GAME_STATES.FINISHED) return;

    if (event.key === 'Escape') {
      handPanel.clearSelection();
      renderActionsOnly();
    } else if (event.key === 'Enter' && state?.isMyTurn && !state?.submitting) {
      const selected = handPanel.getSelectedIds();
      if (selected.length > 0) {
        event.preventDefault();
        onPlayCards?.(selected);
      }
    } else if ((event.key === 'p' || event.key === 'P') && state?.isMyTurn && state?.canPass && !state?.submitting) {
      event.preventDefault();
      onPassTurn?.();
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', onKeyDown);
  }

  return {
    element: root,
    update(nextSnapshot) {
      state = nextSnapshot;
      renderAll();
    },
    setNotification(notification) {
      latestNotification = notification;
      bannerSlot.innerHTML = renderGameNotification({ notification: latestNotification });
    },
    clearSelection() {
      handPanel.clearSelection();
    },
    destroy() {
      if (typeof document !== 'undefined') {
        document.removeEventListener('keydown', onKeyDown);
      }
    },
  };
}
