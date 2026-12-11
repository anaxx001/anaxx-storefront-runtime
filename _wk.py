import re

p = 'src/server/worker.ts'
s = open(p).read()

s = s.replace("""  missingStorePage,
  previewBanner,""", """  missingStorePage,
  previewBanner,
  productNotFoundPage,""")
s = s.replace("import { collection, storeBody } from '../render/markup';",
              "import { collection, productBody, storeBody } from '../render/markup';")
s = s.replace("import { storeGate } from '../lib/gate';",
              "import { storeGate } from '../lib/gate';\nimport type { ProductView } from '../lib/view-model';\nimport { productHref, storeHref } from '../lib/paths';")

anchor = "function absolute(url: string, _base: string, logo: string | null): string {"

prod_seo = '''/**
 * Per-product SEO. The title names the piece and the store, the description is
 * the piece's own words when it has any, and a preview page stays noindex so a
 * draft never gets indexed.
 */
function seoForProduct(
  store: Store,
  vm: ReturnType<typeof buildViewModel>,
  p: ProductView,
  base: string
) {
  const priceText = p.priced ? p.priceLabel : 'Price on request';
  const own = (p.description || '').trim().replace(/\\s+/g, ' ');
  const fallback = `${p.name} in ${p.category} at ${store.name}. ${priceText}. Order on WhatsApp.`;
  const description = (own ? own.slice(0, 220) : fallback).slice(0, 300);
  const path = productHref(store.slug, p.id, false);
  return {
    title: `${p.name} · ${store.name}`.slice(0, 120),
    description,
    canonical: vm.preview ? `${base}${path}?preview=1` : `${base}${path}`,
    image: p.image
      ? absolute(p.image, base, store.logo_url)
      : vm.seo.ogImage
        ? absolute(vm.seo.ogImage, base, store.logo_url)
        : null,
    robots: vm.preview || vm.status !== 'live' ? 'noindex, nofollow' : 'index, follow',
  };
}

'''

assert anchor in s
s = s.replace(anchor, prod_seo + anchor, 1)

old = """  const banner = res.preview
    ? previewBanner("""
new = """  /* 4. a product path is a filter on this store's own rows. An id that is not
     here (including another store's id) is a 404, never a cross-tenant read. */
  if (res.productId) {
    const product = vm.products.find((p) => p.id === res.productId);
    if (!product || !vm.features.productPage) {
      return htmlNoStore(
        productNotFoundPage(store.name, storeHref(store.slug, res.preview)),
        404,
        {
          'x-anaxx-product': 'missing',
          'x-anaxx-store': store.slug,
          'x-anaxx-products': 'fetched',
        }
      );
    }
    const page = documentShell({
      seo: seoForProduct(store, vm, product, base),
      theme: vm.theme,
      body: productBody(vm, product),
      banner: res.preview
        ? previewBanner(`product · ${esc(product.name)} · ${esc(store.slug)} · ${esc(vm.tier)}`)
        : undefined,
      preview: res.preview,
      status: 'ok',
    });
    return (res.preview ? htmlNoStore : html)(page, 200, {
      'x-anaxx-store': store.slug,
      'x-anaxx-product': product.id,
      'x-anaxx-tier': vm.tier,
      'x-anaxx-source': res.source,
      'x-anaxx-products': 'fetched',
    });
  }

  const banner = res.preview
    ? previewBanner("""
assert old in s
s = s.replace(old, new, 1)

open(p, 'w').write(s)
print('worker patched')
