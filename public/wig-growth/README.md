# ANAXX · Wig Growth master template

The updated build of ANAXX-WIGS-HAIR-GROWTH-MASTER-TEMPLATE.zip (the zip you sent on
13 December, which is no longer on this machine), taken from the live wig Growth template at
https://anaxx-wig-growth.pages.dev (the site behind https://folkapp.link/link/RuGLN7c),
taken 14 December 2026.

This folder began as a byte-identical snapshot of that deployment. The storefront CSS has
since received intentional, source-controlled design refinements in this repository. MANIFEST.json
now records the exact current bytes of every file, so future copies can be verified against this tree.

## What is in here

```
index.html            the shell: theme-color, favicon, the three stylesheets, the module entry
app/start.js          entry. boots the app, swaps broken images for the strand mark
app/pages.js          routes and page composition (home, shop, categories, category, cart, piece, policies)
app/growth.js         the Growth-tier sections: split wordmark header, sticky bar, hero with veil,
                      fact ticker, category mosaic, product cards ("View piece"), story band,
                      closing panel, footer band, bottom dock
app/products.js       product card and product detail, image gallery from the images[] array
app/model.js          loads data/store.json + data/catalogue.json and validates them
app/theme.js          turns the store theme colours into contrast-safe CSS variables
assets/runtime.js     the shared client runtime (router, DOM helpers, cart, drawer, checkout)
assets/base.css       base layer + the Wig Growth design tokens
assets/boutique.css   shop-side layer
assets/master.css     the master layout layer (header, hero, mosaic, cards, bands, dock, spinner)
assets/strand.svg     favicon / image fallback
fonts/                28 self-hosted files: Cormorant Garamond display, DM Sans body
data/store.json       the store: name, wordmark, theme, hero, benefits, about, faq, delivery, footer
data/catalogue.json   4 categories, 9 products, each with an images[] array
images/               14 campaign and product images
```

## Editing it

It is a static site, no build step, no bundler. Edit the files and reload.

- Brand, copy, colours, hero, FAQ, footer: `data/store.json`
- Products, prices, categories, per-product images: `data/catalogue.json`
  (`images` is an array; the first entry is the primary, the rest become the detail thumbnails)
- Looks and layout: `assets/master.css` plus `assets/base.css` tokens
- Section markup and behaviour: `app/growth.js`

Preview locally from this folder with any static server, e.g. `python3 -m http.server 8080`,
then open http://localhost:8080. It will not render off the `file://` protocol, because the
app is an ES module and it fetches the two JSON files.

## Deploying it

```
npx wrangler pages deploy . --project-name anaxx-wig-growth
```
or Cloudflare dashboard > Workers & Pages > anaxx-wig-growth > Create deployment > Direct
upload, and drop this folder as-is.

## Provenance

- Live source of truth: https://anaxx-wig-growth.pages.dev, crawled file by file.
- The older copy kept in the templates repo (`anaxx001/anaxx-commerce-templates`,
  `wig/wig-growth/`) is a Vite build: minified, content-hashed `assets/index-*.js`. This zip
  is the newer modular version (readable `app/*.js`, no hashes), so it is editable in place
  where that one is not. Nothing was changed in the templates repo by this delivery.
