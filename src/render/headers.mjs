// Cloudflare Pages _headers for the deployment. Lives here rather than inline
// in the build so the cache policy is covered by the test suite: the mobile
// menu shipped to nobody because the unhashed bundle URL was served immutable
// for a year, so a phone kept the old bundle after the deploy.
//
// Pages appends the Cache-Control of every matching rule, and a wildcard over
// the bundle folder also matches the unhashed alias, so the two policies end up
// concatenated with immutable winning. So: no wildcard over the bundle folder.
// Every immutable rule names one content-addressed file; the unhashed alias is
// the only thing served must-revalidate.
export const headersFor = ({ clientFile, cssFile = null }) => `/assets/app.js
  Cache-Control: public, max-age=0, must-revalidate

/assets/${clientFile}
  Cache-Control: public, max-age=31536000, immutable

/assets/app.css
  Cache-Control: public, max-age=0, must-revalidate

/assets/wig-master.css
  Cache-Control: public, max-age=0, must-revalidate

${
  cssFile
    ? `/assets/${cssFile}
  Cache-Control: public, max-age=31536000, immutable

`
    : ''
}/assets/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/robots.txt
  Cache-Control: max-age=3600

/sitemap.xml
  Cache-Control: max-age=3600
`;

// kept for older imports; prefer headersFor({ clientFile })
export const HEADERS = headersFor({ clientFile: 'app.HASH.js' });
