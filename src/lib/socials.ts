/**
 * Store social links.
 *
 * The owner's standing rule: social links in the footer are ICONS ONLY, no
 * text. So this module does the two things markup cannot do safely by itself:
 *
 *  1. validate what it renders. A stored URL is only linked when it is https
 *     and its host really is the network it is filed under, so a row that
 *     somehow holds `javascript:…` or `https://evil.example/instagram` never
 *     becomes a tappable link on a public store page.
 *  2. carry the brand glyph. Paths are the official 24x24 network marks
 *     (simple-icons geometry), drawn inline so there is no icon font, no
 *     network request and no dependency.
 *
 * Column names match the proposed migration (database/migration_010): the four
 * nullable columns stores.instagram_url, tiktok_url, facebook_url, x_url.
 */

export type SocialKey = 'instagram' | 'tiktok' | 'facebook' | 'x';

export interface SocialLink {
  key: SocialKey;
  /** Accessible name, since the link shows no text. */
  label: string;
  href: string;
}

interface SocialSpec {
  key: SocialKey;
  label: string;
  /** Registrable domains this link may point at, including short-link hosts. */
  hosts: string[];
  path: string;
}

export const SOCIAL_SPECS: readonly SocialSpec[] = Object.freeze([
  {
    key: 'instagram',
    label: 'Instagram',
    hosts: ['instagram.com', 'instagr.am'],
    path: 'M12 0C8.74 0 8.333.015 7.053.072 5.775.132 4.905.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.012 8.333 0 8.74 0 12s.015 3.667.072 4.947c.06 1.277.261 2.148.558 2.913.306.788.717 1.459 1.384 2.126.667.666 1.336 1.079 2.126 1.384.766.296 1.636.499 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.06 2.148-.262 2.913-.558.788-.306 1.459-.718 2.126-1.384.666-.667 1.079-1.335 1.384-2.126.296-.765.499-1.636.558-2.913.06-1.28.072-1.687.072-4.947s-.015-3.667-.072-4.947c-.06-1.277-.262-2.149-.558-2.913-.306-.789-.718-1.459-1.384-2.126C21.319 1.347 20.651.935 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.061 1.17-.256 1.805-.421 2.227-.224.562-.479.96-.899 1.382-.419.419-.824.679-1.38.896-.42.164-1.065.36-2.235.413-1.274.057-1.649.07-4.859.07-3.211 0-3.586-.015-4.859-.074-1.171-.061-1.816-.256-2.236-.421-.569-.224-.96-.479-1.379-.899-.421-.419-.69-.824-.9-1.38-.165-.42-.359-1.065-.42-2.235-.045-1.26-.061-1.649-.061-4.844 0-3.196.016-3.586.061-4.861.061-1.17.255-1.814.42-2.234.21-.57.479-.96.9-1.381.419-.419.81-.689 1.379-.898.42-.166 1.051-.361 2.221-.421 1.275-.045 1.65-.06 4.859-.06l.045.03zm0 3.678c-3.405 0-6.162 2.76-6.162 6.162 0 3.405 2.76 6.162 6.162 6.162 3.405 0 6.162-2.76 6.162-6.162 0-3.405-2.76-6.162-6.162-6.162zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm7.846-10.405a1.441 1.441 0 1 1-2.882 0 1.441 1.441 0 0 1 2.882 0z',
  },
  {
    key: 'tiktok',
    label: 'TikTok',
    hosts: ['tiktok.com'],
    path: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
  },
  {
    key: 'facebook',
    label: 'Facebook',
    hosts: ['facebook.com', 'fb.com', 'fb.me'],
    path: 'M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z',
  },
  {
    key: 'x',
    label: 'X',
    hosts: ['x.com', 'twitter.com'],
    path: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
  },
]);

const STORE_FIELDS: Record<SocialKey, string> = {
  instagram: 'instagram_url',
  tiktok: 'tiktok_url',
  facebook: 'facebook_url',
  x: 'x_url',
};

function hostOf(raw: string): string | null {
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw.replace(/^\/\//, '')}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

/**
 * A URL the store row may link to, or null. Accepts a bare handle-ish host
 * ("instagram.com/velora") by assuming https, but never a non-http scheme.
 */
export function normaliseSocialUrl(raw: unknown, key: SocialKey): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;
  const spec = SOCIAL_SPECS.find((s) => s.key === key);
  if (!spec) return null;
  const host = hostOf(trimmed);
  if (!host) return null;
  if (!spec.hosts.some((h) => host === h || host.endsWith(`.${h}`))) return null;
  const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  url.protocol = 'https:';
  return url.toString();
}

/** Every social link this store actually has, in brand order. Empty when none. */
export function socialLinks(store: Record<string, unknown> | null | undefined): SocialLink[] {
  if (!store) return [];
  const out: SocialLink[] = [];
  for (const spec of SOCIAL_SPECS) {
    const href = normaliseSocialUrl(store[STORE_FIELDS[spec.key]], spec.key);
    if (href) out.push({ key: spec.key, label: spec.label, href });
  }
  return out;
}

/** Inline glyph for one network. Decorative: the link carries the name. */
export function socialIcon(key: SocialKey, size = 18): string {
  const spec = SOCIAL_SPECS.find((s) => s.key === key);
  if (!spec) return '';
  return `<svg class="foot__social-ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="${spec.path}"/></svg>`;
}
