// The store's own hero image, applied to a served bundle in memory.
// The admin saves hero_image_url on the store row; nothing read it before.

const SAMPLE_HERO: Record<'wig-starter' | 'skin-growth' | 'skin-starter', string[]> = {
  'wig-starter': ['/images/hero-campaign.jpg'],
  'skin-growth': ['hero.jpg'],
  'skin-starter': ['hero.jpg'],
};

export function heroImageFor(themeRaw: unknown): string {
  let theme: Record<string, unknown> = {};
  if (themeRaw && typeof themeRaw === 'object') theme = themeRaw as Record<string, unknown>;
  else if (typeof themeRaw === 'string' && themeRaw.trim().startsWith('{')) {
    try { theme = JSON.parse(themeRaw) as Record<string, unknown>; } catch (e) { theme = {}; }
  }
  const v = theme.hero_image_url;
  const url = typeof v === 'string' ? v.trim() : '';
  return /^(https?:\/\/|\/)/i.test(url) ? url : '';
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
export function heroPositionFor(themeRaw: unknown): string {
  let theme: Record<string, unknown> = {};
  if (themeRaw && typeof themeRaw === 'object') theme = themeRaw as Record<string, unknown>;
  else if (typeof themeRaw === 'string' && themeRaw.trim().startsWith('{')) {
    try { theme = JSON.parse(themeRaw) as Record<string, unknown>; } catch { theme = {}; }
  }
  const position = typeof theme.hero_image_position === 'string' ? theme.hero_image_position.trim() : '';
  return HERO_POSITIONS.has(position) ? position : '50% 50%';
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
    // readStarterAsset rewrites root-relative asset paths to the tenant mount
    // before this substitution runs. Match both the original template path
    // and its rewritten /tpl-starter/<slug>/... form.
    if (sample.startsWith('/')) {
      const escaped = sample.replace(/[.*+?^${}()|[\]\\]/g, '\\  for (const sample of SAMPLE_HERO[which]) out = out.split(sample).join(url ? safe : '');');
      const mountedOrRoot = new RegExp(`(?:/tpl-starter/[a-z0-9-]+)?${escaped}`, 'g');
      out = out.replace(mountedOrRoot, url ? safe : '');
    } else {
      out = out.split(sample).join(url ? safe : '');
    }
  }
  return out;
}
