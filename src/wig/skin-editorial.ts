

/** Skincare-only editorial refinements and empty-media cleanup. */
export const SKIN_EDITORIAL_CSS = `
/* A calmer, more editorial storefront rhythm. */
.hero { padding-block: clamp(3.5rem, 7vw, 6.5rem) clamp(2rem, 4vw, 3.5rem); }
.hero__grid { align-items: center; gap: clamp(2rem, 5vw, 5.5rem); }
.hero__content { max-width: 620px; }
.hero__eyebrow, .section-eyebrow, .eyebrow { letter-spacing: .19em; }
.hero__heading { max-width: 11ch; font-size: clamp(3.2rem, 6.5vw, 6.2rem); line-height: .94; letter-spacing: -.035em; }
.hero__subtext { max-width: 42ch; line-height: 1.7; }
.hero__media-frame { border-radius: 3px; box-shadow: 0 24px 70px rgba(58,36,27,.12); }
.hero__floating { border-radius: 3px; box-shadow: 0 18px 48px rgba(58,36,27,.14); }
.section { padding-block: var(--section-y); }
.section-heading { margin-bottom: clamp(1.8rem, 3vw, 3rem); }
.section-heading__title { max-width: 17ch; line-height: 1.04; letter-spacing: -.02em; }
.story-layout { gap: clamp(2.5rem, 7vw, 7rem); }
.story-layout__img-wrap { border-radius: 3px; box-shadow: 0 22px 60px rgba(58,36,27,.10); }
.story-layout__inset { border-radius: 3px; }
.category-grid { gap: clamp(12px, 1.8vw, 22px); }
.category-card__media { border-radius: 3px; }
.category-card__img { transition: transform 700ms var(--ease-out); }
.category-card:hover .category-card__img { transform: scale(1.035); }
.promo-banner__content { padding-inline: clamp(24px, 6vw, 88px); }
.promo-banner__media { min-height: 390px; }
.newsletter { border-top: 1px solid var(--line); }

/* No empty frames or broken sample-photo placeholders in a new store. */
img[src=""] { display: none !important; }
.hero__media-frame:has(.hero__media-img[src=""]) { display: none !important; }
.hero__grid:has(.hero__media-img[src=""]) { grid-template-columns: 1fr !important; }
.story-layout__media:has(.story-layout__img[src=""]) { display: none !important; }
.story-layout:has(.story-layout__img[src=""]) { grid-template-columns: 1fr !important; }
.promo-banner__media:has(.promo-banner__img[src=""]) { display: none !important; }
.promo-banner__grid:has(.promo-banner__img[src=""]) { grid-template-columns: 1fr !important; }
.about-image-band__item:has(img[src=""]) { display: none !important; }
.about-image-band:not(:has(.about-image-band__item img:not([src=""]))) { display: none !important; }
@media (max-width: 760px) {
  .hero { padding-top: clamp(2.25rem, 7vw, 3.5rem); }
  .hero__heading { font-size: clamp(2.8rem, 11vw, 4.2rem); }
  .story-layout { gap: 2rem; }
  .promo-banner__grid { grid-template-columns: 1fr; }
  .promo-banner__media { min-height: 260px; }
  .about-image-band { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 420px) {
  .hero__floating { right: 10px; left: auto; max-width: 220px; }
  .about-image-band { grid-template-columns: 1fr; }
}
`;
