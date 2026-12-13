import io, re
def rw(p, pairs):
    s = io.open(p, encoding="utf-8").read()
    o = s
    for old, new in pairs:
        if old not in s:
            print("MISS", old[:70].replace("\n", "\\n"))
            continue
        s = s.replace(old, new, 1)
    io.open(p, "w", encoding="utf-8").write(s)
    print("ok" if s != o else "unchanged", p)

# ---- document.ts: badge only for explicit demos ----
rw("src/render/document.ts", [
("${demoBadge()}", "${o.demo ? demoBadge() : ''}"),
])

# ---- markup.ts: drop dead legacy story body, footer link, cart heading ----
s = io.open("src/render/markup.ts", encoding="utf-8").read()
start = s.index('/** @deprecated was rendered as the old "story" band; unreachable now. */')
end = s.index('/**\n * Closing panel:')
dead = s[start:end]
print("removing legacy story chars:", len(dead))
s = s[:start] + s[end:]
io.open("src/render/markup.ts", "w", encoding="utf-8").write(s)

rw("src/render/markup.ts", [
("""    pieces ? `<a href="#story">Our story</a>` : '',\n""", ""),
("""  <div class="wrap">
    <div class="sec-head">
      <p class="eyebrow">Your basket</p>
      <h2 class="sec-title sec-title--sm" id="cart-title">Cart</h2>
      <p class="sec-note">Kept on this device, for ${esc(vm.name)} only.</p>
    </div>
    <div class="cart__empty" data-cart-empty>
      <p class="cart__empty-t">Your cart is empty</p>
      <p class="cart__empty-d">Add pieces from the collection and they gather here. Nothing is charged online: the order goes to ${esc(
        vm.name
      )} as one WhatsApp message.</p>
      <a class="btn btn--ghost" href="${attrUrl(vm.nav.shop)}">Browse the collection</a>
    </div>""",
"""  <div class="wrap">
    ${
      standalone
        ? `<p class="cart__back"><a class="cart__back-link" href="${attrUrl(
            vm.nav.shop
          )}">&larr; Continue shopping</a></p>
    <h1 class="sec-title sec-title--sm cart__title" id="cart-title">Your cart</h1>`
        : `<h2 class="sec-title sec-title--sm cart__title" id="cart-title">Your cart</h2>`
    }
    <div class="cart__empty" data-cart-empty>
      <p class="cart__empty-t">Your cart is empty</p>
      <p class="cart__empty-d">Browse ${esc(vm.name)} and add what you want here.</p>
      <a class="btn btn--ghost" href="${attrUrl(vm.nav.shop)}">Browse the collection</a>
    </div>"""),
])
