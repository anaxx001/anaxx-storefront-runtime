import io
def rw(p, pairs):
    s = io.open(p, encoding="utf-8").read()
    o = s
    for old, new in pairs:
        if old not in s:
            print("MISS", p, old[:60].replace("\n", "\\n"))
            continue
        s = s.replace(old, new, 1)
    io.open(p, "w", encoding="utf-8").write(s)
    print("ok" if s != o else "unchanged", p)

# ---------- document.ts: badge only when the store is explicitly a demo ----------
rw("src/render/document.ts", [
("""export interface DocumentOptions {""",
"""export interface DocumentOptions {
  /**
   * True only when the store is explicitly designated a demo (stores.is_demo,
   * or the `demo` key in its theme). A live store never gets this badge, and a
   * preview session is signalled by the preview banner, not by this badge.
   */
  demo?: boolean;"""),
])

# ---------- worker.ts: pass demo through ----------
rw("src/server/worker.ts", [
("""    const page = documentShell({
      seo: seoForProduct(store, vm, product, base),
      theme: vm.theme,
      body: productBody(vm, product),""",
"""    const page = documentShell({
      seo: seoForProduct(store, vm, product, base),
      theme: vm.theme,
      body: productBody(vm, product),
      demo: vm.demo,"""),
("""  const body = documentShell({
    seo,
    theme: vm.theme,
    body: storeBody(vm),""",
"""  const body = documentShell({
    seo,
    theme: vm.theme,
    body: storeBody(vm),
    demo: vm.demo,"""),
])

# ---------- markup.ts: storeBody page map, cart page, pageShell ----------
rw("src/render/markup.ts", [
("""  const mediaAlt = vm.hero.image ? vm.hero.imageAlt : shots[0]?.alt || vm.name;
  const cart = vm.features.cart;
""",
"""  const mediaAlt = vm.hero.image ? vm.hero.imageAlt : shots[0]?.alt || vm.name;
"""),
("""    if (vm.page === 'shop')
      return pageShell(vm, `${pageHead('Shop', 'The full catalogue', vm.nav.home, `Back to ${vm.name}`, true)}${collection(vm)}${contactBand(vm)}${cartSection(vm)}`);
    if (vm.page === 'categories')
      return pageShell(vm, `${pageHead('Categories', 'Browse', vm.nav.home, `Back to ${vm.name}`, true)}${categoryIndexSection(vm)}${contactBand(vm)}${cartSection(vm)}`);
    if (vm.page === 'category') return pageShell(vm, `${categoryPage(vm)}${cartSection(vm)}`);
    if (vm.page === 'cart') return pageShell(vm, `${pageHead('Cart', 'Your basket', vm.nav.shop, 'Continue shopping', true)}${cartSection(vm, true)}${contactBand(vm)}`);
    // Landing: hero, a few highlights, and doors into the real pages.
    return pageShell(vm, `${hero(vm)}${ticker(vm)}${assurance(vm)}${featuredSection(vm)}${story(vm)}${contactBand(vm)}${cartSection(vm)}`);""",
"""    if (vm.page === 'shop')
      return pageShell(vm, `${pageHead('Shop', 'The full catalogue', vm.nav.home, `Back to ${vm.name}`, true)}${collection(vm)}${cartSection(vm)}`);
    if (vm.page === 'categories')
      return pageShell(vm, `${pageHead('Categories', 'Browse', vm.nav.home, `Back to ${vm.name}`, true)}${categoryIndexSection(vm)}${cartSection(vm)}`);
    if (vm.page === 'category') return pageShell(vm, `${categoryPage(vm)}${cartSection(vm)}`);
    // Cart: one heading, one way back, the order. No marketing, no contact
    // band, no page head duplicating the cart's own title.
    if (vm.page === 'cart') return pageShell(vm, cartSection(vm, true));
    // Landing: hero, a few highlights, and doors into the real pages.
    return pageShell(vm, `${hero(vm)}${ticker(vm)}${assurance(vm)}${featuredSection(vm)}${contactBand(vm)}${cartSection(vm)}`);"""),
("""  return `${header(vm)}<main id="main">${hero(vm)}${ticker(vm)}${assurance(vm)}${categoriesSection(vm)}${collection(vm)}${story(vm)}${cartSection(
    vm
  )}${contactBand(vm)}</main>${bands(vm)}${footer(vm)}${vm.features.quickView ? quickViewShell() : ''}${clientData(vm)}`;""",
"""  // Starter: the compact single page. Story band and its "shop the
  // collection" close are gone; the collection is the page.
  return `${header(vm)}<main id="main">${hero(vm)}${ticker(vm)}${assurance(vm)}${categoriesSection(vm)}${collection(vm)}${cartSection(
    vm
  )}${contactBand(vm)}</main>${bands(vm)}${footer(vm)}${vm.features.quickView ? quickViewShell() : ''}${clientData(vm)}`;"""),
])

# ---------- footer: the #story anchor no longer exists ----------
s = io.open("src/render/markup.ts", encoding="utf-8").read()
import re
for m in re.finditer(r'[^\n]*#story[^\n]*', s):
    print("STORY LINK:", m.group(0))
