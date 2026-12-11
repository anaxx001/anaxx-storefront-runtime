# Fonts

Vendored so a fresh clone builds with no sibling project:

- **Cormorant Garamond** (400, 400 italic, 600) - display serif, used for brand wordmarks and headlines.
- **DM Sans** (400, 500, 700) - interface and body.

Both are licensed under the SIL Open Font License 1.1, which permits bundling and redistribution.
Full licence text: https://openfontlicense.org/open-font-license-official-text/

The runtime ships these files as `/assets/fonts/*.woff2` and declares them in `src/styles/app.css`
with `font-display: swap`.
