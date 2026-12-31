/**
 * BIG TWO CLUB — CardBack Component (card-back.js)
 * Original pixel-art Black, Gold & Mystic Purple card back.
 */

export function renderCardBack({ assetManager = null } = {}) {
  const url = assetManager ? assetManager.getUrl('cardBackPreview') : '';
  return `
    <span class="pcard__back" aria-label="Face-down playing card">
      ${
        url
          ? `<img src="${url}" alt="" class="pcard__back-img pixel-art" />`
          : '<span class="pcard__back-fallback" aria-hidden="true">♠</span>'
      }
    </span>
  `;
}
