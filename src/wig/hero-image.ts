// The store's own hero image, applied to a served bundle in memory.
// The admin saves hero_image_url on the store row; nothing read it before.

const SAMPLE_HERO: Record<'wig-starter' | 'skin-growth' | 'skin-starter', string[]> = {
  'wig-starter': ['hero-campaign.jpg'],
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

export function applyHeroImage(
  text: string,
  which: 'wig-starter' | 'skin-growth' | 'skin-starter',
  themeRaw: unknown
): string {
  const url = heroImageFor(themeRaw);
  if (!url) return text;
  const safe = url.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  let out = text;
  for (const sample of SAMPLE_HERO[which]) out = out.split(sample).join(safe);
  return out;
}
