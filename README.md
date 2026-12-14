# anaxx-storefront-runtime

One app, one build, one deploy that serves **every** Anaxx storefront from the database.

A store is a row in Supabase. Adding a store is a database write; it is not a new project, a new build
or a new deployment. This repository is the shared runtime that all standard Anaxx Starter and Growth
stores are served from. Bespoke client builds stay on their own separate projects (that was the
owner's explicit decision) so nothing store-specific is ever forked into this one.

Phase 1 scope: render a store from its row, with its own theme, catalogue, tier, WhatsApp number and
SEO. No schema changes, no admin writes, no checkout.

Deployed preview: <https://anaxx-storefront-preview.pages.dev>

---

## What it is

- **Server-rendered HTML** for every page, no client framework. The worker turns a database row into
  a complete document (markup, critical CSS inlined, JSON island for hydration) in a single pass.
- **Tenant resolution at request time** from the hostname, the path or a preview query parameter.
- **Per-store theming** driven by `stores.theme`, written into CSS custom properties on `<html>`.
- **Tier-gated features** from a single feature map (`starter` | `growth`), never duplicated markup.
- **Opt-in Wig Growth master storefront** for Growth wig stores: `stores.theme.template = "wig-master"` selects the master composition and its scoped stylesheet; store identity, catalogue, images, prices and WhatsApp details still come from that store's Supabase rows. Other Starter and Growth stores keep the standard renderer.
- **Real static files** for `robots.txt` and `sitemap.xml` (generated at build time from live stores).
- **Tiny client bundle** (~4.6 KB raw) that upgrades tier features (filter, sort, quick view) and
  repairs images that failed to load. It is an enhancement, never a requirement: with JS off, every
  product, price and order link is already in the HTML.

## Requirements

- Node.js 20 or newer (Wrangler wants 22.19 for some commands; deploy works on 20).
- A Cloudflare account with the Pages project below.
- `GH_TOKEN` only for pushing this repo, never for running it.

## How to build

```bash
npm install
npm run build      # writes dist/ : worker bundle, client bundle, /assets, robots.txt, sitemap.xml
npm run typecheck  # tsc --noEmit, strict
```

`npm run build` does exactly three things, in `scripts/build.mjs`:

1. bundles the worker (`src/server/worker.ts`) as an ESM Cloudflare Pages `_worker.js` with esbuild;
2. bundles the client (`src/client/app.js`) as an IIFE and inlines the stylesheet as a generated
   module so first paint needs no extra CSS round-trip;
3. copies the vendored `public/fonts/` through and generates `robots.txt` plus `sitemap.xml` from the live `stores` table
   (build-time only; if the database is unreachable the last good copies are kept).

## How to deploy

```bash
export CLOUDFLARE_API_TOKEN=...      # Pages:Edit on this account
export CLOUDFLARE_ACCOUNT_ID=...
npm run build
npx wrangler pages deploy dist --project-name anaxx-storefront-preview --branch main
```

The project is `anaxx-storefront-preview`. It is a **preview** environment and the UI says so: a slim
banner appears only when `preview=1` is in the URL, and never on a plain visit.

## How tenant resolution works

Resolution is pure and deterministic (`src/lib/resolve.ts`), given only `hostname`, `pathname` and
`search`. Precedence, highest first:

| # | Rule | Example | `source` |
|---|------|---------|----------|
| 1 | Explicit path `/s/<slug>` | `/s/velora-hair` | `path` |
| 2 | Subdomain first label, when the host is under a configured base domain | `velora-hair.anaxx-storefront.pages.dev` | `subdomain` |
| 3 | Preview query `?store=<slug>` | `/?store=velora-hair&preview=1` | `query` |
| 4 | Nothing | `/` on the base domain | `none` |

Details that matter:

- The hostname is lowercased, the port is dropped and trailing dots (FQDN root markers) are stripped,
  in that order: `Velora-Hair.…pages.dev.:443` resolves as `velora-hair`.
- A base domain on its own (`anaxx-storefront-preview.pages.dev`) is **no tenant**, never a store.
- A reserved first label (`www`, `api`, `app`, `preview`, `static`, `assets`, `admin`, `dashboard`,
  `docs`) is never a store. This is what keeps Cloudflare's `<hash>.<project>.pages.dev` deployment
  hosts from being mistaken for tenants.
- A subdomain *deeper* than one label (`a.b.<base>`) is not a tenant.
- `<slug>.localhost` is accepted as the local-development equivalent; browsers resolve it locally and
  it cannot be spoofed from the internet.
- A foreign host (`shop.example.com`) is not turned into a store; only an explicit path or preview
  query on such a host selects one.
- IPv6 literals and empty hosts resolve to `none` without throwing.
- Slugs are validated against `^[a-z0-9]+(?:-[a-z0-9]+)*$`, max 63 chars. A path segment is
  case-folded first (`/s/VELORA` → `velora`), then validated. Anything invalid (percent-encoded
  traversal, spaces, double hyphens, leading hyphen, `<>`) is marked `malformed` and the request
  gets the missing-store page with a 404. Malformed never silently becomes a different store.
- `preview` is a *mode*, not a source. It is true only for `preview=1`; `preview=0` and
  `preview=true` are false. It is the only thing that unlocks draft/archived stores and the only
  thing that lets `?tier=` override a store's tier.

Live routes:

```
/s/velora-hair                     Starter store
/s/neria-skin                      Growth store
/?store=glow-beauty&preview=1      preview mode, banner visible
/s/does-not-exist                  404 missing-store page
```

## Where the anon key lives, and why that is safe

`src/config/runtime.ts` holds the Supabase **publishable (anon)** key and project URL in plain text,
with a comment saying so. That is deliberate, not an oversight:

- The key is designed to be embedded in browsers; it identifies the project, it does not authorise
  anything. Every table it can touch is governed by Row Level Security.
- `stores` has a **column-level grant**: the anon role may read only the public presentation columns
  (`id, name, slug, tagline, logo_url, theme, currency, whatsapp_number, status, tier` …). Table-wide
  `select=*` is revoked, and `owner_email`, `notes`, `customer_name`, `cloudflare_project`, `live_url`
  and `repo_url` are refused by Postgres, not by client code. `tests/isolation.test.ts` proves all of
  this against the live project on every run.
- The runtime also names its columns explicitly in every query, so a future column addition cannot
  leak into the HTML by accident.
- No `service_role` key, no database password, no Cloudflare token is in this repository. Deployment
  credentials are read from the environment.

If you fork this, rotate nothing: the key is public by design. If the project's RLS is ever changed,
that is the thing to re-verify.

## Layout

```
src/config/runtime.ts     project URL, publishable key, base domains, path prefix
src/config/tier-map.ts    slug -> tier fallback map (used only when the row has no tier)
src/lib/resolve.ts        tenant resolution (pure)
src/lib/theme.ts          tier resolution + feature map + theme tokens -> CSS variables
src/lib/whatsapp.ts       number normalisation and wa.me URL construction
src/lib/format.ts         money formatting (minor units -> ₦ label)
src/lib/view-model.ts     store + products -> everything the renderer needs
src/lib/api.ts            Supabase reads (explicit column lists)
src/render/*.ts           document shell, markup, skeleton/error/empty states
src/styles/app.css        the design system, token-driven
src/client/app.js         tier feature upgrade + image repair (progressive enhancement)
src/server/worker.ts      the Pages worker: route, fetch, render, cache, 404
scripts/build.mjs         esbuild + static generation
public/fonts/             vendored Cormorant Garamond + DM Sans woff2 (SIL OFL 1.1)
tests/*.test.ts           vitest: resolve, tier, whatsapp, isolation
```

## Tests

```bash
npm test          # vitest run
```

Four suites, 48 assertions: resolution (hostname, path, query, malformed, unknown), Starter vs Growth
gating, WhatsApp URL construction for two different numbers, and live tenant isolation against the
Supabase project with the publishable key.

## Limitations (Phase 1)

- Tier is presentation only. Nothing stops a Starter store from being served Growth features by
  editing a database row; enforcement needs a schema change (see the Phase 2 proposal in the report).
- One product image is used as the card image; the gallery is carried in data for Growth quick view.
- No cart, no checkout, no payment. Ordering is a WhatsApp link.
- No per-store custom domain mapping yet; tenants resolve on the shared host.
- Sitemap is generated at build time, so a store added after a deploy appears in the sitemap only
  after the next build. The store itself is served immediately.
