// The neutral "no photograph" tile.
//
// A store owner may publish a product before it has a picture. That must never
// break the storefront and must never be papered over with another store's
// photograph, a template demo shot or a stock image. So the runtime owns one
// plain graphic of its own: warm neutral paper with a simple picture mark, no
// product, no face, no branding. It is served under the tenant mount so the
// template's own safeUrl() (root-absolute or https, no whitespace) accepts it.

/** Path, relative to the tenant mount, where this asset answers. */
export const NO_IMAGE_ASSET = 'assets/no-image.svg';

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1122 1402" role="img" aria-label="No photograph yet">
<title>No photograph yet</title>
<rect width="1122" height="1402" fill="#ede9e3"/>
<g fill="none" stroke="#b3a597" stroke-width="26" stroke-linecap="round" stroke-linejoin="round">
<rect x="371" y="561" width="380" height="280" rx="30"/>
<circle cx="478" cy="651" r="32"/>
<path d="M371 799l108-95 91 77 61-51 116 91"/>
</g>
</svg>`;

/** `${mount}/assets/no-image.svg` - always a safe, root-absolute URL. */
export function placeholderSrc(mount: string): string {
  return `${mount}/${NO_IMAGE_ASSET}`;
}

/** True for the placeholder request, whatever tree is being read. */
export function isNoImageAsset(rest: string): boolean {
  return rest === NO_IMAGE_ASSET;
}

export function noImageResponse(): Response {
  return new Response(SVG, {
    status: 200,
    headers: {
      'content-type': 'image/svg+xml; charset=utf-8',
      'cache-control': 'public, max-age=300',
      'x-anaxx-placeholder': 'no-image',
    },
  });
}
