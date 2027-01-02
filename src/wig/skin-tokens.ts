/**
 * The skincare growth/master template's design tokens, verbatim from the
 * approved build's src/styles/tokens.css.
 *
 * Why this file exists: the approved master's entry imported only globals.css
 * and never imported tokens.css, so the built stylesheet uses 33 custom
 * properties (--serif, --text-hero, --forest, --container, --ease-out, …) that
 * it never defines. The hero therefore fell back to the browser default: 16px
 * Times New Roman. The copied template files stay byte-identical on disk (that
 * is the port rule), so the missing token layer is restored in memory on the
 * way out by src/wig/skin.ts. Values are the template's own, character for
 * character; nothing here is invented.
 */
export const SKIN_TOKEN_CSS = `:root{
--forest:#3A241B;--forest-deep:#271710;--forest-soft:#6B4A3A;
--ivory:#FBF6EF;--ivory-warm:#F4EADF;--beige:#ECE0D1;
--sage:#B59A85;--sage-light:#D8C7B6;
--charcoal:#2A201B;--charcoal-soft:#6E6157;
--champagne:#C49A6C;--champagne-muted:#D8C2A2;
--accent:#C98A6B;--accent-soft:#EBD2C1;
--white:#FFFFFF;--line:#E6DACB;--line-light:#F1E8DB;
--error:#B0573F;--error-bg:#F7ECE7;
--surface:var(--ivory);--surface-2:var(--ivory-warm);
--ink:var(--charcoal);--ink-soft:var(--charcoal-soft);--ink-faint:#9A8C7E;
--brand:var(--forest);--brand-ink:var(--ivory);--accent-ink:#6E4326;
--gold:var(--champagne);--gold-soft:var(--champagne-muted);
--serif:'Cormorant Garamond','Georgia','Times New Roman',serif;
--sans:'DM Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;
--text-xs:0.75rem;--text-sm:0.8125rem;--text-base:0.9375rem;--text-md:1.0625rem;
--text-lg:1.25rem;--text-xl:1.5rem;--text-2xl:2rem;--text-3xl:2.75rem;--text-4xl:3.5rem;
--text-hero:clamp(2.6rem, 6.2vw, 5.25rem);
--section-y:clamp(4.5rem, 8vw, 7.5rem);--container:1240px;--container-narrow:860px;--gutter:24px;
--radius-sm:4px;--radius:8px;--radius-lg:14px;--radius-pill:999px;
--shadow-soft:0 8px 30px rgba(58, 36, 27, 0.06);
--shadow-lift:0 18px 44px rgba(58, 36, 27, 0.10);
--shadow-card:0 2px 10px rgba(58, 36, 27, 0.05);
--ease-out:cubic-bezier(0.16, 1, 0.3, 1);
--ease-smooth:cubic-bezier(0.45, 0, 0.15, 1);
--transition:260ms cubic-bezier(0.45, 0, 0.15, 1);
--transition-slow:600ms cubic-bezier(0.16, 1, 0.3, 1);
--safe-bottom:env(safe-area-inset-bottom, 0px);
--float-stack:calc(76px + var(--safe-bottom));
}
@media (max-width: 640px){:root{--gutter:18px;--section-y:clamp(3.25rem, 11vw, 4.5rem);--float-stack:calc(84px + var(--safe-bottom));}}
`;

/**
 * The template gates every section behind `.reveal{opacity:0}` and only clears
 * it when its IntersectionObserver fires `.is-visible`. On the runtime several
 * of those sections never got observed (they are mounted after the observer
 * snapshot), so they stayed invisible. The page must paint without JS timing,
 * so the gate is neutralised in memory. Same rule the template already ships
 * for prefers-reduced-motion.
 */
export const SKIN_REVEAL_CSS = `html:not(.ax-skin-motion) .reveal,html:not(.ax-skin-motion) .reveal.is-visible{opacity:1 !important;transform:none !important}
`;
