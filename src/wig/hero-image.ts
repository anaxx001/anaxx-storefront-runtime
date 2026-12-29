// The store's own hero image, applied to a served bundle in memory.
// The admin saves hero_image_url on the store row; nothing read it before.

const SAMPLE_HERO: Record<'wig-starter' | 'skin-growth' | 'skin-starter', string[]> = {
  'wig-starter': ['/images/hero-campaign.jpg'],
  'skin-growth': ['hero.jpg'],
  'skin-starter': ['hero.jpg'],
};

export function heroImageFor(themeRaw: unknown, key = 'hero_image_url'): string {
  let theme: Record<string, unknown> = {};
  if (themeRaw && typeof themeRaw === 'object') theme = themeRaw as Record<string, unknown>;
  else if (typeof themeRaw === 'string' && themeRaw.trim().startsWith('{')) {
    try { theme = JSON.parse(themeRaw) as Record<string, unknown>; } catch (e) { theme = {}; }
  }
  const v = theme[key];
  const url = typeof v === 'string' ? v.trim() : '';
  return (/^https:\/\//i.test(url) || (/^\/(?!\/)/.test(url))) ? url : '';
}

/** Optional phone-specific hero image, independent of desktop and legacy gallery art. */
export function heroMobileImageFor(themeRaw: unknown): string {
  const url = heroImageFor(themeRaw, 'hero_mobile_image_url');
  return url && !/[\\\s]/.test(url) ? url : '';
}

/** Optional art-directed wide desktop banner; the main hero remains the fallback. */
export function heroDesktopImageFor(themeRaw: unknown): string {
  const url = heroImageFor(themeRaw, 'hero_desktop_image_url');
  return url && !/[\\\s]/.test(url) ? url : '';
}


/** Three independently uploaded hero photographs. Invalid/missing sides stay empty. */
export function heroImagesFor(themeRaw: unknown, fallback = ''): { left: string; center: string; right: string } {
  let theme: Record<string, unknown> = {};
  if (themeRaw && typeof themeRaw === 'object') theme = themeRaw as Record<string, unknown>;
  else if (typeof themeRaw === 'string' && themeRaw.trim().startsWith('{')) {
    try { theme = JSON.parse(themeRaw) as Record<string, unknown>; } catch { theme = {}; }
  }
  const read = (key: string) => {
    const value = theme[key];
    const url = typeof value === 'string' ? value.trim() : '';
    return (/^https:\/\//i.test(url) || /^\/(?!\/)/.test(url)) ? url : '';
  };
  return {
    left: read('hero_image_left_url'),
    center: read('hero_image_center_url') || read('hero_image_url') || fallback,
    right: read('hero_image_right_url'),
  };
}

const HERO_POSITIONS = new Set([
  '50% 50%',
  '50% 35%',
  '50% 65%',
  '50% 20%',
  '50% 80%',
  '35% 50%',
  '65% 50%',
]);

/** The store's chosen crop focus; never accept arbitrary CSS from the database. */
export function heroPositionFor(themeRaw: unknown, key = 'hero_image_position'): string {
  let theme: Record<string, unknown> = {};
  if (themeRaw && typeof themeRaw === 'object') theme = themeRaw as Record<string, unknown>;
  else if (typeof themeRaw === 'string' && themeRaw.trim().startsWith('{')) {
    try { theme = JSON.parse(themeRaw) as Record<string, unknown>; } catch { theme = {}; }
  }
  const position = typeof theme[key] === 'string' ? String(theme[key]).trim() : '';
  return HERO_POSITIONS.has(position) ? position : '50% 50%';
}

export function heroDesktopPositionFor(themeRaw: unknown): string {
  return heroPositionFor(themeRaw, 'hero_desktop_image_position');
}

/** Wide-screen skincare banner override; never changes the mobile/template hero. */
export function heroDesktopCssFor(themeRaw: unknown): string {
  const url = heroDesktopImageFor(themeRaw);
  if (!url) return '';
  const safe = url.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const position = heroDesktopPositionFor(themeRaw);
  return `
@media (min-width: 900px) {
  .hero .hero__media-frame { aspect-ratio: 16 / 9; height: auto; min-height: 0; overflow: hidden; }
  .hero .hero__media-img { content: url("${safe}"); width: 100%; height: 100%; object-fit: cover; object-position: ${position}; }
}
@media (max-width: 899.98px) {
  .hero .hero__media-img { content: none; }
  .hero .hero__media-frame { aspect-ratio: auto; }
}
`;
}

export function applyHeroImage(
  text: string,
  which: 'wig-starter' | 'skin-growth' | 'skin-starter',
  themeRaw: unknown
): string {
  const url = heroImageFor(themeRaw);
  let blankCopy = false;
  let theme: Record<string, unknown> = {};
  if (themeRaw && typeof themeRaw === 'object') theme = themeRaw as Record<string, unknown>;
  else if (typeof themeRaw === 'string' && themeRaw.trim().startsWith('{')) {
    try { theme = JSON.parse(themeRaw) as Record<string, unknown>; } catch (e) { theme = {}; }
  }
  blankCopy = theme.blankCopy === true;
  if (!url && !blankCopy) return text;
  const safe = url.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  let out = text;
  for (const sample of SAMPLE_HERO[which]) {
    // The asset reader rewrites template-relative art onto the tenant mount
    // before this substitution runs, so the sample path may already carry a
    // prefix: /tpl-skin/<slug>/images/hero.jpg (or /tpl-skin/<slug>/p/... in
    // preview). Matching only /tpl-starter/ left the skincare hero as a broken
    // doubled path, so the mount prefix is matched for every template.
    const literal = sample.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const mount = '/tpl-[a-z0-9-]+\\/[a-z0-9-]+(?:\\/p)?';
    const prefix = sample.startsWith('/') ? `(?:${mount})?` : `(?:${mount}\\/images\\/)?`;
    const pattern = new RegExp(prefix + literal, 'g');
    out = out.replace(pattern, url ? safe : '');
  }
  return out;
}


/** Responsive transparent-PNG composition for both skincare master templates. */
export const SKIN_HERO_CUTOUT_CSS = `
.hero:has(.hero__media-img[src*=".png"]) {
  padding-block: 0;
  background: var(--ivory, #f7f4eb);
}
.hero:has(.hero__media-img[src*=".png"]) .hero__grid {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.04fr) minmax(0, .96fr);
  gap: 0;
  align-items: stretch;
  min-height: min(76svh, 780px);
}
.hero:has(.hero__media-img[src*=".png"]) .hero__content {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: center;
  max-width: none;
  padding: clamp(42px, 7vw, 92px) clamp(24px, 4vw, 64px) clamp(42px, 7vw, 92px) 0;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__heading {
  max-width: 12ch;
  font-size: clamp(3rem, 6vw, 6rem);
  line-height: .96;
  font-weight: 600;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__subtext {
  max-width: 40ch;
  font-size: clamp(1rem, 1.3vw, 1.12rem);
}
.hero:has(.hero__media-img[src*=".png"]) .hero__actions {
  justify-content: flex-start;
  align-items: center;
  gap: 12px;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__media {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: flex-end;
  justify-content: flex-end;
  min-width: 0;
  min-height: 100%;
  background: transparent;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__media-frame {
  display: flex;
  align-items: flex-end;
  justify-content: flex-end;
  width: 100%;
  height: 100%;
  min-height: 100%;
  aspect-ratio: auto;
  overflow: visible;
  border-radius: 0;
  background: transparent;
  box-shadow: none;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__media-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: right bottom;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__media-overlay {
  display: none;
}
@media (max-width: 760px) {
  .hero:has(.hero__media-img[src*=".png"]) .hero__grid {
    display: block;
    min-height: clamp(680px, 94svh, 760px);
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__content {
    width: 70%;
    padding: 36px 0 350px;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__heading {
    max-width: 9ch;
    font-size: clamp(2.55rem, 10vw, 4rem);
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__subtext {
    max-width: 30ch;
    font-size: .94rem;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__actions {
    display: flex;
    flex-direction: row;
    justify-content: flex-start;
    align-items: flex-start;
    flex-wrap: wrap;
    gap: 8px;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__media {
    position: absolute;
    right: 0;
    bottom: 0;
    width: 72%;
    height: 48%;
    min-height: 0;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__media-frame {
    min-height: 0;
  }
}
@media (max-width: 390px) {
  .hero:has(.hero__media-img[src*=".png"]) .hero__content {
    width: 72%;
    padding-top: 30px;
    padding-bottom: 340px;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__heading {
    font-size: clamp(2.35rem, 10.4vw, 3.25rem);
  }
}

/* Theme-tinted blur spills across the transparent PNG edge for a soft blend. */
.hero:has(.hero__media-img[src*=".png"]) .hero__media {
  isolation: isolate;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__media-frame {
  position: relative;
  isolation: isolate;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__media-frame::before {
  content: "";
  position: absolute;
  z-index: 2;
  pointer-events: none;
  top: -3%;
  bottom: -3%;
  left: -30%;
  width: 66%;
  background: linear-gradient(90deg,
    var(--ivory, #f7f4eb) 0%,
    color-mix(in srgb, var(--ivory, #f7f4eb) 88%, transparent) 40%,
    transparent 100%);
  -webkit-backdrop-filter: blur(30px);
  backdrop-filter: blur(30px);
  mask-image: linear-gradient(90deg, #000 0%, #000 38%, transparent 100%);
}
.hero:has(.hero__media-img[src*=".png"]) .hero__heading {
  max-width: 11ch;
  font-size: clamp(4rem, 7vw, 7.2rem);
  line-height: .9;
  letter-spacing: -.045em;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__subtext {
  max-width: 37ch;
  font-size: clamp(1.08rem, 1.55vw, 1.28rem);
  line-height: 1.55;
}
@media (max-width: 760px) {
  .hero:has(.hero__media-img[src*=".png"]) .hero__content {
    justify-content: center;
    width: 72%;
    padding-top: clamp(48px, 8vh, 70px);
    padding-bottom: 360px;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__heading {
    max-width: 9ch;
    font-size: clamp(3rem, 11vw, 4.3rem);
    line-height: .92;
    letter-spacing: -.04em;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__subtext {
    max-width: 29ch;
    font-size: clamp(1rem, 3.5vw, 1.12rem);
    line-height: 1.5;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__media-frame::before {
    top: -20%;
    left: -34%;
    width: 76%;
    background: linear-gradient(180deg,
      var(--ivory, #f7f4eb) 0%,
      color-mix(in srgb, var(--ivory, #f7f4eb) 90%, transparent) 36%,
      transparent 100%);
    -webkit-backdrop-filter: blur(26px);
    backdrop-filter: blur(26px);
    mask-image: linear-gradient(180deg, #000 0%, #000 35%, transparent 100%);
  }
}
@media (max-width: 390px) {
  .hero:has(.hero__media-img[src*=".png"]) .hero__content {
    width: 74%;
    padding-top: 42px;
    padding-bottom: 350px;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__heading {
    font-size: clamp(2.8rem, 11.5vw, 3.7rem);
  }
}

/* Mobile cutout: natural copy flow above the image, no full-height flex spacer. */
.hero:has(.hero__media-img[src*=".png"]) .hero__heading {
  font-size: clamp(4.25rem, 7.5vw, 7.8rem);
  line-height: .9;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__subtext {
  font-size: clamp(1.15rem, 1.65vw, 1.42rem);
  line-height: 1.55;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__actions {
  flex-direction: column;
  align-items: flex-start;
  gap: 14px;
  margin-top: 8px;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__actions .btn {
  min-height: 58px;
  padding: 1rem 2rem;
  font-size: 1rem;
}
.hero:has(.hero__media-img[src*=".png"]) .hero__media-frame::before {
  left: -43%;
  width: 82%;
  -webkit-backdrop-filter: blur(38px);
  backdrop-filter: blur(38px);
}
@media (max-width: 760px) {
  .hero:has(.hero__media-img[src*=".png"]) .hero__grid {
    position: relative;
    display: block;
    min-height: clamp(720px, 96svh, 820px);
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__content {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    align-items: flex-start;
    width: 100%;
    min-height: 0;
    padding: 30px 24px 0;
    gap: 14px;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__heading {
    max-width: 12ch;
    font-size: clamp(3rem, 10vw, 4rem);
    line-height: .94;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__subtext {
    max-width: 32ch;
    font-size: 1.08rem;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__actions {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
    margin-top: 8px;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__actions .btn {
    min-height: 50px;
    padding: .8rem 1.35rem;
    font-size: .94rem;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__media {
    position: absolute;
    right: 0;
    bottom: 118px;
    width: min(88%, 560px);
    height: 45%;
    max-height: 390px;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__media-frame::before {
    top: -18%;
    bottom: -2%;
    left: -40%;
    width: 88%;
    background: linear-gradient(180deg,
      var(--ivory, #f7f4eb) 0%,
      color-mix(in srgb, var(--ivory, #f7f4eb) 94%, transparent) 30%,
      color-mix(in srgb, var(--ivory, #f7f4eb) 42%, transparent) 68%,
      transparent 100%);
    -webkit-backdrop-filter: blur(32px);
    backdrop-filter: blur(32px);
    mask-image: linear-gradient(180deg, #000 0%, #000 48%, transparent 100%);
  }
}
@media (max-width: 390px) {
  .hero:has(.hero__media-img[src*=".png"]) .hero__grid { min-height: 740px; }
  .hero:has(.hero__media-img[src*=".png"]) .hero__content {
    padding-top: 26px;
    gap: 12px;
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__heading {
    font-size: clamp(2.8rem, 10.8vw, 3.55rem);
  }
  .hero:has(.hero__media-img[src*=".png"]) .hero__media {
    bottom: 112px;
    width: 90%;
    height: 44%;
  }
}

`;


/**
 * Lower the floating hero card on desktop so more of the hero image stays
 * visible, moving it moderately below the previous bottom offset (~50-60% of
 * the card clears the frame). Mobile positioning stays untouched (template default).
 */
export const SKIN_HERO_CARD_CSS = `
@media (min-width: 900px) {
  .hero__floating {
    left: auto !important;
    right: clamp(14px, 2vw, 26px) !important;
    bottom: -36px !important;
    top: auto !important;
    max-width: min(272px, 56%);
    z-index: 3;
  }
}
`;

export const DECORATIVE_SLOTS: Record<'skin-growth' | 'skin-starter', ReadonlyArray<{ key: string; file: string }>> = {
  'skin-growth': [
    { key: 'promo', file: 'promo.jpg' },
    { key: 'story', file: 'story.jpg' },
    { key: 'ritual', file: 'ritual.jpg' },
    { key: 'evening', file: 'evening.jpg' },
    { key: 'texture', file: 'texture.jpg' },
  ],
  'skin-starter': [
    { key: 'promo', file: 'promo.jpg' },
    { key: 'ritual', file: 'ritual.jpg' },
    { key: 'evening', file: 'evening.jpg' },
    { key: 'texture', file: 'texture.jpg' },
  ],
};

/** Validated per-store decorative/campaign image overrides from theme.decorative_images. */
export function decorativeImagesFor(themeRaw: unknown): Record<string, string> {
  let theme: Record<string, unknown> = {};
  if (themeRaw && typeof themeRaw === 'object') theme = themeRaw as Record<string, unknown>;
  else if (typeof themeRaw === 'string' && themeRaw.trim().startsWith('{')) {
    try { theme = JSON.parse(themeRaw) as Record<string, unknown>; } catch { theme = {}; }
  }
  let raw = theme.decorative_images;
  if (typeof raw === 'string' && raw.trim().startsWith('{')) {
    try { raw = JSON.parse(raw); } catch { raw = null; }
  }
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const url = typeof v === 'string' ? v.trim() : '';
    if (url && !/[\\\s]/.test(url) && (/^https:\/\//i.test(url) || /^\/(?!\/)/.test(url))) {
      out[k] = url;
    }
  }
  return out;
}

/** Swap only configured decorative/campaign images; never touches product photography. */
export function applyDecorativeImages(
  text: string,
  which: 'skin-growth' | 'skin-starter',
  themeRaw: unknown
): string {
  const overrides = decorativeImagesFor(themeRaw);
  const slots = DECORATIVE_SLOTS[which];
  let out = text;
  const mount = '/tpl-[a-z0-9-]+\\/[a-z0-9-]+(?:\\/p)?';
  for (const { key, file } of slots) {
    const url = overrides[key];
    const literal = file.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&');
    // The template ships sample photographs in these slots. Keep an image only
    // when this store has an explicit decorative_images override; otherwise
    // clear the complete URL so the renderer can collapse its media wrapper.
    const pattern = new RegExp(`(?:${mount})?\\\\/images\\\\/${literal}`, 'g');
    const safe = url ? url.replace(/\\\\/g, '\\\\\\\\').replace(/"/g, '\\\\"') : '';
    out = out.replace(pattern, safe);
  }
  return out;
}
