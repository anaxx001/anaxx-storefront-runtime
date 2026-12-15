/*
 * ─────────────────────────────────────────────────────────────
 * STORE CONFIG — the only file that changes between stores.
 * Loaded by index.html before the app bundle, so it can be edited
 * on a deployed site without rebuilding.
 * ─────────────────────────────────────────────────────────────
 */
window.__STORE_CONFIG__ = {
  /* Identity ─────────────────────────────────────────────── */
  slug: 'velora-hair', // public.stores.slug — resolves the store row
  name: 'Velora Hair',
  tagline: 'Confidence begins with the right hair.',
  logo: '/favicon.svg',

  /* Ordering ─────────────────────────────────────────────── */
  whatsapp: '2347036637197', // digits only, international format
  whatsappDisplay: '+234 703 663 7197',
  whatsappIntro: 'Hello Velora Hair, I would like to order:',

  /* Money ────────────────────────────────────────────────── */
  currency: 'NGN',
  currencySymbol: '₦',
  locale: 'en-NG',

  /* Data (public, anon) ──────────────────────────────────── */
  supabaseUrl: 'https://rartqeehwlaonuwibrzf.supabase.co',
  supabaseAnonKey: 'sb_publishable_F5knW-qKqBUis1Rr1sh-Fw_ZMGiF0YS',

  /* Palette tokens — written onto :root at boot ───────────── */
  palette: {
    espresso: '#291c1b',
    'espresso-soft': '#3a2a28',
    ivory: '#faf6f0',
    champagne: '#c5a16b',
    'champagne-deep': '#a8854f',
    rose: '#c99b9b',
    beige: '#e9dfd3',
    ink: '#282321',
    'ink-muted': '#6b5f59',
  },
};
