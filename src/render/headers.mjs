/**
 * Cloudflare Pages `_headers` for the deployment. Lives here rather than inline
 * in the build so the cache policy is covered by the test suite: the mobile
 * menu shipped to nobody because /assets/app.js was a fixed URL served
 * `immutable` for a year, so a phone kept the old bundle after the deploy.
 *
 * The rule for the unhashed alias is deliberately narrow and comes first:
 * anything still holding pre-hash HTML can load it, and it must revalidate so
 * it can never pin an old bundle again. Only content-addressed names are
 * allowed to be immutable.
 */
export const HEADERS = `/assets/app.js
  Cache-Control: public, max-age=0, must-revalidate

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/robots.txt
  Cache-Control: public, max-age=3600

/sitemap.xml
  Cache-Control: public, max-age=3600
`;
