/**
 * BIG TWO CLUB — GameActionPanel Component (src/components/game-table/game-action-panel.js)
 * Uses Phase 5 CombinationValidator ONLY for instant non-authoritative preview feedback;
 * authoritative validation is always executed on the trusted backend via MoveValidator.
 */

import { CombinationValidator } from '../../game-modes/big-two/engine/combination-validator.js';
import { formatCombinationLabel } from '../../services/game/game-service.js';
import { escapeHtml } from '../../utils/formatters.js';

const previewValidator = new CombinationValidator();

export function renderGameActionPanel({
  selectedIds = [],
  isMyTurn = false,
  canPass = false,
  submitting = false,
  isFinished = false,
}) {
  const count = selectedIds.length;
  let previewLabel = 'Select cards to play';
  let previewClass = 'text-muted';
  let validShape = false;

  if (isFinished) {
    previewLabel = 'Match completed — gameplay locked';
  } else if (count > 0) {
    const evalRes = previewValidator.evaluate(selectedIds);
    if (evalRes.valid) {
      validShape = true;
      previewLabel = `Selected (${count}): ${formatCombinationLabel(evalRes.combination.type)}`;
      previewClass = 'text-gold';
    } else {
      previewLabel = `Selected (${count}): Not a valid combination`;
      previewClass = 'gt-preview--invalid';
    }
  } else if (!isMyTurn) {
    previewLabel = 'Waiting for active player...';
  }

  const playDisabled = isFinished || !isMyTurn || submitting || count === 0 || !validShape;
  const passDisabled = isFinished || !isMyTurn || submitting || !canPass;

  return `
    <div class="gt-action-panel" role="region" aria-label="Turn actions">
      <div class="gt-action-panel__preview">
        <span class="pixel-mono ${previewClass}" id="gt-selection-preview">${escapeHtml(previewLabel)}</span>
      </div>
      <div class="gt-action-panel__buttons">
        <button
          type="button"
          id="gt-btn-play"
          class="pixel-btn pixel-btn--gold pixel-btn--lg"
          ${playDisabled ? 'disabled' : ''}
        >
          ${submitting ? 'Submitting...' : `Play Cards (${count})`}
        </button>
        <button
          type="button"
          id="gt-btn-pass"
          class="pixel-btn pixel-btn--purple pixel-btn--lg"
          ${passDisabled ? 'disabled' : ''}
        >
          Pass Turn
        </button>
      </div>
    </div>
  `;
}
