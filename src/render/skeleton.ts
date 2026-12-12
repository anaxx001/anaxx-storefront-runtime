/**
 * Skeletons and error block.
 *
 * The server renders real HTML, so the first paint is never a skeleton: these
 * are used by the client retry path (error state -> retry -> skeleton while the
 * partial is fetched). Every skeleton block has the same box model as the thing
 * it stands in for, so swapping it out does not move anything (no CLS).
 */

const CARD = `<div class="sk-card">
      <div class="sk sk--media"></div>
      <div class="sk sk--line sk--w70"></div>
      <div class="sk sk--line sk--w45"></div>
    </div>`;

export function skeletonMarkup(cards = 4): string {
  return `<p class="skeleton__note" role="status">Loading the collection…</p>
<div class="skeleton" aria-hidden="true">
  <div class="sk-hero">
    <div class="sk-hero__text">
      <div class="sk sk--line sk--w45"></div>
      <div class="sk sk--xl"></div>
      <div class="sk sk--line sk--w80"></div>
    </div>
  </div>
  <div class="skeleton__grid">${Array.from({ length: cards }, () => CARD).join('')}</div>
</div>`;
}

export function errorMarkup(message: string, storeSlug: string): string {
  return `<section class="page">
  <div class="wrap page__inner">
    <p class="eyebrow">Storefront</p>
    <h1 class="page__title">That did not load</h1>
    <p class="page__lede">${message}</p>
    <div class="page__actions">
      <button class="btn btn--solid" type="button" id="retry">Try again</button>
      <a class="btn btn--ghost" href="/s/${storeSlug}">Reload the store</a>
    </div>
    <p class="page__meta">Store: <code>${storeSlug}</code></p>
  </div>
</section>`;
}
